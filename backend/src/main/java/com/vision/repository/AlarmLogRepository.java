package com.vision.repository;

import com.vision.entity.AlarmLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AlarmLogRepository extends JpaRepository<AlarmLog, Long>, AlarmLogRepositoryCustom {
    List<AlarmLog> findByTargetUserIdAndAcknowledgedStatusAndDataEndStatusOrderByOccurredTimestampDesc(
            Long targetUserId, String acknowledgedStatus, String dataEndStatus);

    List<AlarmLog> findByTargetUserIdAndDataEndStatusOrderByOccurredTimestampDesc(
            Long targetUserId, String dataEndStatus);

    Optional<AlarmLog> findByIdAndTargetUserIdAndDataEndStatus(Long id, Long targetUserId, String dataEndStatus);

    List<AlarmLog> findAllByAlarmGroupIdAndDataEndStatus(String alarmGroupId, String dataEndStatus);

    void deleteAllByTargetUserId(Long targetUserId);

    boolean existsBySourceEventIdAndTargetUserId(String sourceEventId, Long targetUserId);

    boolean existsByAlarmRequestId(Long alarmRequestId);

    boolean existsByAlarmRequestIdAndTargetUserId(Long alarmRequestId, Long targetUserId);

    List<AlarmLog> findTop100ByAppStatusOrderByIdAsc(String status);

    List<AlarmLog> findTop100ByEmailStatusOrderByIdAsc(String status);

    List<AlarmLog> findTop100ByTeamsStatusOrderByIdAsc(String status);

}
