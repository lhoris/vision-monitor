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
@Table(name = "TB_M26_ALARM_RULE")
@Getter
@Setter
@NoArgsConstructor
public class AlarmRule extends BaseAudit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "ALARM_RULE_ID")
    private Long id;

    @Column(name = "ALARM_CODE", nullable = false, length = 50)
    private String code;

    @Column(name = "ALARM_NAME", nullable = false, length = 100)
    private String name;

    @Column(name = "ALARM_NAME_KO", length = 100)
    private String nameKo;

    @Column(name = "ALARM_NAME_EN", length = 100)
    private String nameEn;

    @Column(name = "ALARM_DESCRIPTION", length = 1000)
    private String description;

    @Column(name = "ALARM_CATEGORY", nullable = false, length = 20)
    private String category = "GENERAL";

    @Column(name = "ACKNOWLEDGEMENT_SCOPE", nullable = false, length = 20)
    private String acknowledgementScope = "INDIVIDUAL";

    @Column(name = "APP_MESSAGE_TEMPLATE", columnDefinition = "TEXT")
    private String appMessageTemplate;

    @Column(name = "EMAIL_SUBJECT_TEMPLATE", columnDefinition = "TEXT")
    private String emailSubjectTemplate;

    @Column(name = "EMAIL_BODY_TEMPLATE", columnDefinition = "TEXT")
    private String emailBodyTemplate;

    @Column(name = "TEAMS_MESSAGE_TEMPLATE", columnDefinition = "TEXT")
    private String teamsMessageTemplate;

    @Column(name = "CLIP_BEFORE_SECONDS", nullable = false)
    private Integer clipBeforeSeconds = 0;

    @Column(name = "CLIP_AFTER_SECONDS", nullable = false)
    private Integer clipAfterSeconds = 0;
}
