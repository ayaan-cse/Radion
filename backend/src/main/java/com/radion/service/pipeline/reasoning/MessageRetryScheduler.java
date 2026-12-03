package com.radion.service.pipeline.reasoning;

import com.radion.domain.models.Message;
import com.radion.repository.MessageRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Service
public class MessageRetryScheduler {

    private static final int RETRY_BATCH_SIZE = 4;

    @jakarta.annotation.PostConstruct
    public void init() {
        log.info("MessageRetryScheduler bean instantiated and initialized!");
    }

    private final MessageRepository messageRepository;
    private final JourneyPipelineOrchestrator orchestrator;

    @Value("${radion.ai.retry-delay-ms:2500}")
    private long retryDelayMs = 2500L;

    public MessageRetryScheduler(MessageRepository messageRepository, JourneyPipelineOrchestrator orchestrator) {
        this.messageRepository = messageRepository;
        this.orchestrator = orchestrator;
    }

    @Scheduled(fixedDelay = 10000)
    @Transactional
    public void processRetryQueue() {
        log.info("MessageRetryScheduler is running...");
        LocalDateTime now = LocalDateTime.now();
        List<Message> failedMessages = messageRepository.findMessagesForRetry(now, PageRequest.of(0, RETRY_BATCH_SIZE));

        if (failedMessages.isEmpty()) {
            return;
        }

        log.info("Found {} failed messages to retry.", failedMessages.size());

        for (int i = 0; i < failedMessages.size(); i++) {
            Message message = failedMessages.get(i);
            log.info("Retrying message ID: {} (Retry Count: {})", message.getId(), message.getRetryCount());

            // Process the message via orchestrator
            orchestrator.processMessage(message);

            if (retryDelayMs > 0 && i < failedMessages.size() - 1) {
                try {
                    Thread.sleep(retryDelayMs);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    log.warn("MessageRetryScheduler interrupted during retry pacing.");
                    break;
                }
            }
        }
    }
}
