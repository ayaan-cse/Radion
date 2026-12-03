package com.radion.service.pipeline.ai.providers;

import com.radion.service.pipeline.ai.LLMProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@RequiredArgsConstructor
public class GeminiProvider implements LLMProvider {

    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";

    private final RestTemplate restTemplate;

    @Value("${radion.ai.gemini.api-key}")
    private String apiKey;

    @Value("${radion.ai.gemini.model:gemini-3.5-flash-lite}")
    private String model = "gemini-3.5-flash-lite";

    @Value("${radion.ai.gemini.fallback-models:gemini-3.1-flash-lite,gemini-3.6-flash,gemini-2.5-flash-lite}")
    private String fallbackModelsConfig = "gemini-3.1-flash-lite,gemini-3.6-flash,gemini-2.5-flash-lite";

    @Value("${radion.ai.gemini.max-retries:3}")
    private int maxRetries = 3;

    @Override
    public String generateText(String prompt) {
        return generateTextWithSystemInstruction(prompt, null);
    }

    public String generateTextWithSystemInstruction(String prompt, String systemInstruction) {
        HttpEntity<Map<String, Object>> entity = buildRequestEntity(prompt, systemInstruction);
        List<String> candidates = buildCandidateModels();
        Exception lastException = null;

        for (int i = 0; i < candidates.size(); i++) {
            String candidateModel = candidates.get(i);
            try {
                return callModelWithRetries(candidateModel, entity);
            } catch (Exception e) {
                lastException = e;
                boolean canFallback = isFallbackEligible(e) && i < candidates.size() - 1;
                if (canFallback) {
                    log.warn("Gemini model '{}' unavailable ({}). Falling back to '{}'.",
                            candidateModel, e.getMessage(), candidates.get(i + 1));
                } else {
                    break;
                }
            }
        }

        log.error("Gemini API call failed across all candidate models {}. Full error:", candidates, lastException);
        String errorMsg = lastException != null ? lastException.getMessage() : "Unknown error";
        throw new RuntimeException("LLM Provider unavailable: " + errorMsg, lastException);
    }

    private HttpEntity<Map<String, Object>> buildRequestEntity(String prompt, String systemInstruction) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        java.util.Map<String, Object> requestBody = new java.util.HashMap<>();
        requestBody.put("contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))));
        requestBody.put("generationConfig", Map.of(
                "temperature", 0.0, // Strictly deterministic for classification and extraction
                "responseMimeType", "application/json" // Enforce JSON
        ));

        if (systemInstruction != null && !systemInstruction.isBlank()) {
            requestBody.put("system_instruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
        }

        return new HttpEntity<>(requestBody, headers);
    }

    private List<String> buildCandidateModels() {
        Set<String> ordered = new LinkedHashSet<>();
        if (model != null && !model.isBlank()) {
            ordered.add(model.trim());
        }
        if (fallbackModelsConfig != null && !fallbackModelsConfig.isBlank()) {
            for (String entry : fallbackModelsConfig.split(",")) {
                if (entry != null && !entry.isBlank()) {
                    ordered.add(entry.trim());
                }
            }
        }
        if (ordered.isEmpty()) {
            ordered.add("gemini-3.5-flash-lite");
        }
        return new ArrayList<>(ordered);
    }

    private String callModelWithRetries(String targetModel, HttpEntity<Map<String, Object>> entity) throws Exception {
        String url = BASE_URL + targetModel + ":generateContent?key=" + apiKey;
        long backoffMs = 1000L;
        int attempts = Math.max(1, maxRetries);

        for (int attempt = 1; attempt <= attempts; attempt++) {
            try {
                Map<String, Object> response = restTemplate.postForObject(url, entity, Map.class);
                List<Map<String, Object>> candidates = (List<Map<String, Object>>) response.get("candidates");
                Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
                List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
                return (String) parts.get(0).get("text");
            } catch (Exception e) {
                // On 429 rate-limit / quota exhaustion, fail fast so we can switch to a fallback model without burning quota.
                if (isRateLimitException(e)) {
                    throw e;
                }
                if (isRetryableServerOrNetworkException(e) && attempt < attempts) {
                    log.warn("Gemini model '{}' failed on attempt {}/{}. Retrying in {}ms. Error: {}",
                            targetModel, attempt, attempts, backoffMs, e.getMessage());
                    sleepWithInterruptCheck(backoffMs);
                    backoffMs *= 2;
                } else {
                    throw e;
                }
            }
        }
        throw new RuntimeException("Gemini model '" + targetModel + "' unavailable after retries");
    }

    private void sleepWithInterruptCheck(long backoffMs) {
        try {
            Thread.sleep(backoffMs);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted during exponential backoff", ie);
        }
    }

    private boolean isRateLimitException(Exception e) {
        return e instanceof HttpStatusCodeException hsce && hsce.getStatusCode().value() == 429;
    }

    private boolean isRetryableServerOrNetworkException(Exception e) {
        if (e instanceof HttpStatusCodeException hsce) {
            int status = hsce.getStatusCode().value();
            return status >= 500 && status <= 599;
        }
        return e instanceof ResourceAccessException;
    }

    private boolean isFallbackEligible(Exception e) {
        if (isRateLimitException(e) || isRetryableServerOrNetworkException(e)) {
            return true;
        }
        // 404 model not found / retired model alias can safely fall back to the next configured model
        return e instanceof HttpStatusCodeException hsce && hsce.getStatusCode().value() == 404;
    }
}