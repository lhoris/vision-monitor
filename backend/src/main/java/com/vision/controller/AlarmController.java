package com.vision.controller;

import com.vision.config.AuthSessionInterceptor;
import com.vision.dto.AlarmIngressRequest;
import com.vision.dto.AuthenticatedUserDto;
import com.vision.dto.AlarmLogDto;
import com.vision.exception.ApiException;
import com.vision.entity.AlarmLog;
import com.vision.repository.AlarmRuleRepository;
import com.vision.repository.AlarmLogRepository;
import com.vision.sse.AlarmEventPublisher;
import com.vision.sse.AlarmSseBroker;
import com.vision.service.AlarmIngressService;
import com.vision.util.ApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.List;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/alarms")
public class AlarmController {
    private final AlarmSseBroker broker;
    private final AlarmEventPublisher publisher;
    private final AlarmLogRepository alarmLogRepository;
    private final String modelServerKey;
    private final AlarmRuleRepository alarmRuleRepository;
    private final AlarmIngressService alarmIngressService;

    @Autowired
    public AlarmController(
            AlarmSseBroker broker,
            AlarmEventPublisher publisher,
            AlarmLogRepository alarmLogRepository,
            @Value("${vision.sse.model-server-key:}") String modelServerKey,
            AlarmRuleRepository alarmRuleRepository,
            AlarmIngressService alarmIngressService
    ) {
        this.broker = broker;
        this.publisher = publisher;
        this.alarmLogRepository = alarmLogRepository;
        this.modelServerKey = modelServerKey;
        this.alarmRuleRepository = alarmRuleRepository;
        this.alarmIngressService = alarmIngressService;
    }

    public AlarmController(AlarmSseBroker broker, AlarmEventPublisher publisher, String modelServerKey) {
        this(broker, publisher, null, modelServerKey, null, null);
    }

    public AlarmController(
            AlarmSseBroker broker,
            AlarmEventPublisher publisher,
            AlarmLogRepository alarmLogRepository,
            String modelServerKey,
            AlarmRuleRepository alarmRuleRepository
    ) {
        this(broker, publisher, alarmLogRepository, modelServerKey, alarmRuleRepository, null);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        return broker.subscribe(user.username());
    }

    @GetMapping("/unacknowledged")
    public ResponseEntity<ApiResponse<List<AlarmLogDto>>> unacknowledged(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        List<AlarmLogDto> alarms = alarmLogRepository.findByTargetUserIdAndAcknowledgedStatusAndDataEndStatusOrderByOccurredTimestampDesc(
                user.id(), "N", "N").stream().map(AlarmLogDto::from).toList();
        return ResponseEntity.ok(ApiResponse.success(alarms));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<AlarmLogDto>>> history(
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user,
            @RequestParam(required = false) Long modelProcessId,
            @RequestParam(required = false) Long videoSourceId,
            @RequestParam(required = false) Long cameraId
    ) {
        List<AlarmLog> logs = modelProcessId == null && videoSourceId == null && cameraId == null
                ? alarmLogRepository.findByTargetUserIdAndDataEndStatusOrderByOccurredTimestampDesc(user.id(), "N")
                : alarmLogRepository.findHistoryByMediaContext(user.id(), "N", modelProcessId, videoSourceId, cameraId);
        List<AlarmLogDto> alarms = logs.stream().map(AlarmLogDto::from).toList();
        return ResponseEntity.ok(ApiResponse.success(alarms));
    }

    @PutMapping("/{alarmId}/acknowledge")
    public ResponseEntity<ApiResponse<AlarmLogDto>> acknowledge(
            @PathVariable Long alarmId,
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        AlarmLog alarm = alarmLogRepository.findByIdAndTargetUserIdAndDataEndStatus(alarmId, user.id(), "N")
                .orElseThrow(() -> new ApiException("ALARM_NOT_FOUND", "알람을 찾을 수 없습니다."));
        List<AlarmLog> acknowledged = alarm.getAlarmGroupId() == null || !isGroupAcknowledgement(alarm.getAlarmType())
                ? List.of(alarm)
                : alarmLogRepository.findAllByAlarmGroupIdAndDataEndStatus(alarm.getAlarmGroupId(), "N");
        LocalDateTime acknowledgedAt = LocalDateTime.now();
        acknowledged.forEach(item -> {
            item.setAcknowledgedStatus("Y");
            item.setAcknowledgedTimestamp(acknowledgedAt);
            item.setAcknowledgedBy(user.id());
        });
        alarmLogRepository.saveAll(acknowledged);
        return ResponseEntity.ok(ApiResponse.success(AlarmLogDto.from(alarm)));
    }

    @PutMapping("/{alarmId}/unacknowledge")
    public ResponseEntity<ApiResponse<AlarmLogDto>> unacknowledge(
            @PathVariable Long alarmId,
            @RequestAttribute(AuthSessionInterceptor.AUTHENTICATED_USER_ATTRIBUTE) AuthenticatedUserDto user
    ) {
        AlarmLog alarm = alarmLogRepository.findByIdAndTargetUserIdAndDataEndStatus(alarmId, user.id(), "N")
                .orElseThrow(() -> new ApiException("ALARM_NOT_FOUND", "알람을 찾을 수 없습니다."));
        List<AlarmLog> restored = alarm.getAlarmGroupId() == null || !isGroupAcknowledgement(alarm.getAlarmType())
                ? List.of(alarm)
                : alarmLogRepository.findAllByAlarmGroupIdAndDataEndStatus(alarm.getAlarmGroupId(), "N");
        restored.forEach(item -> {
            item.setAcknowledgedStatus("N");
            item.setAcknowledgedTimestamp(null);
            item.setAcknowledgedBy(null);
        });
        alarmLogRepository.saveAll(restored);
        return ResponseEntity.ok(ApiResponse.success(AlarmLogDto.from(alarm)));
    }

    @PostMapping("/events")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> ingest(
            @RequestHeader(value = "X-Model-Server-Key", required = false) String providedKey,
            @RequestBody AlarmIngressRequest request
    ) {
        requireModelServerKey(providedKey);
        if (alarmIngressService != null) {
            alarmIngressService.register(request);
        } else {
            publisher.publishToAll(request.toSsePayload());
        }
        return ResponseEntity.accepted().body(ApiResponse.success(Map.of("accepted", true)));
    }

    private void requireModelServerKey(String providedKey) {
        if (modelServerKey.isBlank() || providedKey == null
                || !MessageDigest.isEqual(
                modelServerKey.getBytes(StandardCharsets.UTF_8),
                providedKey.getBytes(StandardCharsets.UTF_8))) {
            throw new ApiException("FORBIDDEN", "Model server authentication failed");
        }
    }

    private boolean isGroupAcknowledgement(String alarmType) {
        if (alarmRuleRepository == null) return false;
        return alarmRuleRepository.findByCodeIgnoreCaseAndDataEndStatus(alarmType, "N")
                .map(rule -> "GROUP".equalsIgnoreCase(rule.getAcknowledgementScope()))
                .orElse(false);
    }
}
