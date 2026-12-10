package com.vision.dto;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;

/** Common alarm contract accepted from model and other backend producers. */
public record AlarmIngressRequest(
        Long id,
        String source,
        String type,
        String severity,
        Long modelProcessId,
        String description,
        Instant occurredAt,
        Map<String, Object> metadata,
        String sourceEventId
) {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter API_DATETIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    public Map<String, Object> toSsePayload() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", id == null ? System.currentTimeMillis() : id);
        payload.put("modelProcessId", modelProcessId);
        payload.put("type", type);
        payload.put("severity", severity);
        payload.put("description", description);
        LocalDateTime occurredAtKst = occurredAt == null
                ? LocalDateTime.now(BUSINESS_ZONE)
                : LocalDateTime.ofInstant(occurredAt, BUSINESS_ZONE);
        payload.put("timestamp", occurredAtKst.format(API_DATETIME_FORMAT));
        payload.put("acknowledged", false);
        payload.put("metadata", metadata == null ? Map.of() : metadata);
        payload.put("source", source);
        payload.put("sourceEventId", sourceEventId);
        return payload;
    }
}
