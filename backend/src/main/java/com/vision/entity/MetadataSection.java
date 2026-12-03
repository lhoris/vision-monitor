package com.vision.entity;

import com.vision.entity.audit.BaseAudit;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "TB_M26_VIDEO_METADATA_SECTION")
@Getter
@Setter
@NoArgsConstructor
public class MetadataSection extends BaseAudit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "METADATA_SECTION_ID")
    private Long id;

    @Column(name = "METADATA_PROFILE_ID", nullable = false)
    private Long metadataProfileId;

    @Column(name = "SECTION_CODE", nullable = false, length = 100)
    private String sectionCode;

    @Column(name = "SECTION_TITLE", nullable = false, length = 200)
    private String sectionTitle;

    @Column(name = "SECTION_TYPE", nullable = false, length = 20)
    private String sectionType;

    @Column(name = "TEXT_DISPLAY_MODE", nullable = false, length = 20)
    private String textDisplayMode = "FREE";

    @Column(name = "SORT_ORDER", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "VISIBLE_STATUS", nullable = false, length = 1)
    private String visibleStatus = "Y";

    @Column(name = "METADATA_QUERY_ID")
    private Long metadataQueryId;

    @Column(name = "REFRESH_INTERVAL_SEC", nullable = false, precision = 10, scale = 1)
    private BigDecimal refreshIntervalSec = BigDecimal.TEN;

    @Column(name = "DEFAULT_TEXT", length = 4000)
    private String defaultText;

    @Column(name = "SECTION_OPTIONS", columnDefinition = "LONGTEXT")
    private String sectionOptions;
}
