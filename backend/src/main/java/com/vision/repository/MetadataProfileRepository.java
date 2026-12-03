package com.vision.repository;

import com.vision.entity.MetadataProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MetadataProfileRepository extends JpaRepository<MetadataProfile, Long> {
    Optional<MetadataProfile> findFirstByVideoSourceIdAndUseStatusAndDataEndStatusOrderByDefaultStatusDescIdAsc(
            Long videoSourceId, String useStatus, String dataEndStatus);
}
