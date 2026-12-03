package com.radion.service.integration;

import com.radion.domain.enums.Platform;
import com.radion.domain.models.ConnectedService;
import com.radion.domain.models.User;
import com.radion.repository.ConnectedServiceRepository;
import com.radion.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SyncManagerServiceTest {

    private UserRepository userRepository;
    private ConnectedServiceRepository connectedServiceRepository;
    private SyncManagerService syncManagerService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        connectedServiceRepository = mock(ConnectedServiceRepository.class);
        syncManagerService = new SyncManagerService(userRepository, connectedServiceRepository, List.of());
        ReflectionTestUtils.setField(syncManagerService, "staleCursorThresholdMinutes", 20L);
    }

    @Test
    void resetsStaleCursorAfterExtendedDowntime() {
        User user = User.builder().id(UUID.randomUUID()).build();
        LocalDateTime threeMonthsAgo = LocalDateTime.now().minusDays(90);
        ConnectedService stale = ConnectedService.builder()
                .user(user)
                .platform(Platform.GMAIL)
                .lastSyncAt(threeMonthsAgo)
                .build();

        when(connectedServiceRepository.findAll()).thenReturn(List.of(stale));

        syncManagerService.advanceStaleCursorsOnStartup();

        assertTrue(stale.getLastSyncAt().isAfter(threeMonthsAgo));
        assertTrue(stale.getLastSyncAt().isAfter(LocalDateTime.now().minusMinutes(1)));
        verify(connectedServiceRepository, times(1)).save(stale);
    }

    @Test
    void preservesRecentCursorOnQuickRestart() {
        User user = User.builder().id(UUID.randomUUID()).build();
        LocalDateTime fiveMinutesAgo = LocalDateTime.now().minusMinutes(5);
        ConnectedService recent = ConnectedService.builder()
                .user(user)
                .platform(Platform.GMAIL)
                .lastSyncAt(fiveMinutesAgo)
                .build();

        when(connectedServiceRepository.findAll()).thenReturn(List.of(recent));

        syncManagerService.advanceStaleCursorsOnStartup();

        assertEquals(fiveMinutesAgo, recent.getLastSyncAt());
        verify(connectedServiceRepository, never()).save(any());
    }
}
