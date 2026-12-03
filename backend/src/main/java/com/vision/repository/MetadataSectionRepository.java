package com.vision.repository;

import com.vision.entity.MetadataSection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MetadataSectionRepository extends JpaRepository<MetadataSection, Long> {
    List<MetadataSection> findAllByMetadataProfileIdAndDataEndStatusOrderBySortOrderAscIdAsc(
            Long metadataProfileId, String dataEndStatus);
}
