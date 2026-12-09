package com.vision.repository;

import com.vision.entity.AlarmLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AlarmLogRepository extends JpaRepository<AlarmLog, Long>, AlarmLogRepositoryCustom {
    List<AlarmLog> findByTargetUserIdAndAcknowledgedStatusAndDataEndStatusOrderByOccurredTimestampDesc(
            Long targetUserId, String acknowledgedStatus, String dataEndStatus);

    List<AlarmLog> findByTargetUserIdAndDataEndStatusOrderByOccurredTimestampDesc(
            Long targetUserId, String dataEndStatus);

    @Query("""
            select log from AlarmLog log
            where log.targetUserId = :targetUserId
              and log.dataEndStatus = :dataEndStatus
              and (:modelProcessId is null or log.modelProcessId = :modelProcessId)
              and (:videoSourceId is null or log.videoSourceId = :videoSourceId)
              and (:cameraId is null or log.cameraId = :cameraId)
              and (
                  log.alarmRequestId is null
                  or log.id = (
                      select min(candidate.id) from AlarmLog candidate
                      where candidate.targetUserId = :targetUserId
                        and candidate.dataEndStatus = :dataEndStatus
                        and candidate.alarmRequestId = log.alarmRequestId
                  )
              )
            order by log.occurredTimestamp desc
            """)
    List<AlarmLog> findHistoryByMediaContext(
            @Param("targetUserId") Long targetUserId,
            @Param("dataEndStatus") String dataEndStatus,
            @Param("modelProcessId") Long modelProcessId,
            @Param("videoSourceId") Long videoSourceId,
            @Param("cameraId") Long cameraId);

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
