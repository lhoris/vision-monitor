package com.vision.dto;

import com.vision.entity.AlarmLog;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import com.vision.util.PrivacyMasking;

/** Alarm log payload shared by the notification bell and alarm list. */
public record AlarmLogDto(
        Long id,
        Long cameraId,
        Long modelProcessId,
        Long videoSourceId,
        String type,
        String alarmName,
        String severity,
        String description,
        String timestamp,
        boolean acknowledged,
        Map<String, Object> metadata,
        Integer clipBeforeSeconds,
        Integer clipAfterSeconds
) {
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final DateTimeFormatter API_DATETIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    public static AlarmLogDto from(AlarmLog alarmLog) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        if (alarmLog.getContext() != null && !alarmLog.getContext().isBlank()) {
            try {
                Map<String, Object> rawMetadata = OBJECT_MAPPER.readValue(alarmLog.getContext(), new TypeReference<Map<String, Object>>() { });
                rawMetadata.forEach((key, value) -> metadata.put(key, PrivacyMasking.alarmVariable(key, value)));
            } catch (JsonProcessingException malformedJson) {
                for (String entry : alarmLog.getContext().split(";")) {
                    String[] pair = entry.split("=", 2);
                    if (pair.length == 2) metadata.put(pair[0], PrivacyMasking.alarmVariable(pair[0], pair[1]));
                }
            }
        }
        Long modelProcessId = alarmLog.getModelProcessId() == null
                ? parseLongValue(metadata.get("modelProcessId")) : alarmLog.getModelProcessId();
        Long cameraId = alarmLog.getCameraId() == null
                ? parseLongValue(metadata.get("cameraId")) : alarmLog.getCameraId();
        Long videoSourceId = alarmLog.getVideoSourceId() == null
                ? parseLongValue(metadata.get("videoSourceId")) : alarmLog.getVideoSourceId();
        return new AlarmLogDto(
                alarmLog.getId(),
                cameraId == null ? 0L : cameraId,
                modelProcessId,
                videoSourceId,
                alarmLog.getAlarmType(),
                alarmLog.getAlarmName() == null ? alarmLog.getAlarmType() : alarmLog.getAlarmName(),
                alarmLog.getSeverity(),
                PrivacyMasking.alarmMessage(alarmLog.getMessage()),
                alarmLog.getOccurredTimestamp() == null ? null : alarmLog.getOccurredTimestamp().format(API_DATETIME_FORMAT),
                "Y".equalsIgnoreCase(alarmLog.getAcknowledgedStatus()),
                metadata,
                normalizeClip(alarmLog.getClipBeforeSeconds()),
                normalizeClip(alarmLog.getClipAfterSeconds())
        );
    }

    private static Long parseLongValue(Object value) {
        if (value == null) return null;
        try { return Long.valueOf(String.valueOf(value)); }
        catch (NumberFormatException ignored) { return null; }
    }

    private static int normalizeClip(Integer value) {
        return value == null ? 0 : Math.max(0, Math.min(value, 10_800));
    }
}
