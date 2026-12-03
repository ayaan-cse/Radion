package com.radion.service.pipeline.ai.providers;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class GeminiProviderTest {

    private RestTemplate restTemplate;
    private GeminiProvider geminiProvider;

    @BeforeEach
    void setUp() {
        restTemplate = mock(RestTemplate.class);
        geminiProvider = new GeminiProvider(restTemplate);
        ReflectionTestUtils.setField(geminiProvider, "apiKey", "test-key");
        ReflectionTestUtils.setField(geminiProvider, "model", "gemini-3.5-flash-lite");
        ReflectionTestUtils.setField(geminiProvider, "fallbackModelsConfig", "gemini-3.1-flash-lite,gemini-3.6-flash");
        ReflectionTestUtils.setField(geminiProvider, "maxRetries", 2);
    }

    private Map<String, Object> successPayload(String text) {
        return Map.of("candidates", List.of(Map.of("content", Map.of("parts", List.of(Map.of("text", text))))));
    }

    @Test
    void usesPrimaryModelWhenAvailable() {
        when(restTemplate.postForObject(contains("gemini-3.5-flash-lite:generateContent"), any(HttpEntity.class), eq(Map.class)))
                .thenReturn(successPayload("{\"ok\":true}"));

        String result = geminiProvider.generateText("hello");

        assertEquals("{\"ok\":true}", result);
        verify(restTemplate, times(1)).postForObject(anyString(), any(HttpEntity.class), eq(Map.class));
    }

    @Test
    void failsFastOn429AndFallsBackToNextModel() {
        HttpClientErrorException tooManyRequests = HttpClientErrorException.create(
                HttpStatus.TOO_MANY_REQUESTS, "Too Many Requests", null,
                "{\"error\":{\"code\":429}}".getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8);

        when(restTemplate.postForObject(contains("gemini-3.5-flash-lite:generateContent"), any(HttpEntity.class), eq(Map.class)))
                .thenThrow(tooManyRequests);
        when(restTemplate.postForObject(contains("gemini-3.1-flash-lite:generateContent"), any(HttpEntity.class), eq(Map.class)))
                .thenReturn(successPayload("{\"fallback\":true}"));

        String result = geminiProvider.generateText("hello");

        assertEquals("{\"fallback\":true}", result);
        verify(restTemplate, times(1)).postForObject(contains("gemini-3.5-flash-lite"), any(HttpEntity.class), eq(Map.class));
        verify(restTemplate, times(1)).postForObject(contains("gemini-3.1-flash-lite"), any(HttpEntity.class), eq(Map.class));
    }

    @Test
    void retriesOn503ThenFallsBackWhenExhausted() {
        HttpServerErrorException unavailable = HttpServerErrorException.create(
                HttpStatus.SERVICE_UNAVAILABLE, "Service Unavailable", null,
                "{\"error\":{\"code\":503}}".getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8);

        when(restTemplate.postForObject(contains("gemini-3.5-flash-lite:generateContent"), any(HttpEntity.class), eq(Map.class)))
                .thenThrow(unavailable);
        when(restTemplate.postForObject(contains("gemini-3.1-flash-lite:generateContent"), any(HttpEntity.class), eq(Map.class)))
                .thenReturn(successPayload("{\"recovered\":true}"));

        String result = geminiProvider.generateText("hello");

        assertEquals("{\"recovered\":true}", result);
        verify(restTemplate, times(2)).postForObject(contains("gemini-3.5-flash-lite"), any(HttpEntity.class), eq(Map.class));
        verify(restTemplate, times(1)).postForObject(contains("gemini-3.1-flash-lite"), any(HttpEntity.class), eq(Map.class));
    }
}
