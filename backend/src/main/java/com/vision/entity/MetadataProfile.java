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

@Entity
@Table(name = "TB_M26_VIDEO_METADATA_PROFILE")
@Getter
@Setter
@NoArgsConstructor
public class MetadataProfile extends BaseAudit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "METADATA_PROFILE_ID")
    private Long id;

    @Column(name = "VIDEO_SOURCE_ID", nullable = false)
    private Long videoSourceId;

    @Column(name = "PROFILE_NAME", nullable = false, length = 200)
    private String profileName;

    @Column(name = "DEFAULT_STATUS", nullable = false, length = 1)
    private String defaultStatus = "N";

    @Column(name = "USE_STATUS", nullable = false, length = 1)
    private String useStatus = "Y";
}
