package com.vision.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.vision.dto.MetadataProfileSaveRequest;
import com.vision.entity.MetadataProfile;
import com.vision.entity.MetadataSection;
import com.vision.exception.ApiException;
import com.vision.repository.MetadataProfileRepository;
import com.vision.repository.MetadataSectionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@RequiredArgsConstructor
public class MetadataProfileService {
    private static final String ACTIVE = "N";
    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final MetadataProfileRepository metadataProfileRepository;
    private final MetadataSectionRepository metadataSectionRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> get(Long sourceId) {
        Map<String, Object> profile = jdbc.query("""
                SELECT METADATA_PROFILE_ID, VIDEO_SOURCE_ID, PROFILE_NAME
                FROM TB_M26_VIDEO_METADATA_PROFILE
                WHERE VIDEO_SOURCE_ID = :sourceId AND USE_STATUS = 'Y' AND DATA_END_STATUS = 'N'
                ORDER BY DEFAULT_STATUS DESC, METADATA_PROFILE_ID
                LIMIT 1
                """, Map.of("sourceId", sourceId), rows -> {
            if (!rows.next()) throw new ApiException("METADATA_PROFILE_NOT_FOUND", "Metadata profile was not found");
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("profileId", rows.getLong("METADATA_PROFILE_ID"));
            result.put("sourceId", String.valueOf(rows.getLong("VIDEO_SOURCE_ID")));
            result.put("profileName", rows.getString("PROFILE_NAME"));
            return result;
        });
        List<Map<String, Object>> sections = jdbc.query("""
                SELECT s.METADATA_SECTION_ID, s.SECTION_CODE, s.SECTION_TITLE, s.SECTION_TYPE,
                       s.TEXT_DISPLAY_MODE,
                       s.SORT_ORDER, s.VISIBLE_STATUS, q.QUERY_CODE, s.REFRESH_INTERVAL_SEC,
                       s.DEFAULT_TEXT, s.SECTION_OPTIONS
                FROM TB_M26_VIDEO_METADATA_SECTION s
                LEFT JOIN TB_M26_METADATA_QUERY q ON q.METADATA_QUERY_ID = s.METADATA_QUERY_ID
                WHERE s.METADATA_PROFILE_ID = :profileId AND s.DATA_END_STATUS = 'N'
                ORDER BY s.SORT_ORDER, s.METADATA_SECTION_ID
                """, Map.of("profileId", profile.get("profileId")), (rs, rowNum) -> {
            Map<String, Object> section = new LinkedHashMap<>();
            section.put("id", rs.getString("SECTION_CODE"));
            section.put("title", rs.getString("SECTION_TITLE"));
            section.put("type", rs.getString("SECTION_TYPE").toLowerCase());
            section.put("textDisplayMode", "LABEL_VALUE".equalsIgnoreCase(rs.getString("TEXT_DISPLAY_MODE")) ? "label_value" : "free");
            section.put("order", rs.getInt("SORT_ORDER"));
            section.put("visible", "Y".equalsIgnoreCase(rs.getString("VISIBLE_STATUS")));
            section.put("queryId", rs.getString("QUERY_CODE"));
            section.put("refreshIntervalSec", rs.getBigDecimal("REFRESH_INTERVAL_SEC"));
            section.put("defaultText", rs.getString("DEFAULT_TEXT"));
            section.put("sourceProfileStatus", "included");
            section.put("mapping", parseOptions(rs.getString("SECTION_OPTIONS")));
            return section;
        });
        profile.put("sections", sections);
        profile.put("updatedAt", java.time.Instant.now().toString());
        return profile;
    }

    @Transactional
    public Map<String, Object> save(Long sourceId, MetadataProfileSaveRequest request) {
        MetadataProfile profile = metadataProfileRepository
                .findFirstByVideoSourceIdAndUseStatusAndDataEndStatusOrderByDefaultStatusDescIdAsc(sourceId, "Y", ACTIVE)
                .orElseGet(() -> newProfile(sourceId));
        Long profileId = metadataProfileRepository.save(profile).getId();

        List<MetadataProfileSaveRequest.MetadataSectionRequest> sections = request == null || request.sections() == null
                ? List.of() : request.sections();
        List<MetadataSection> activeSections = metadataSectionRepository
                .findAllByMetadataProfileIdAndDataEndStatusOrderBySortOrderAscIdAsc(profileId, ACTIVE);
        activeSections.forEach(section -> endSection(section, sourceId));
        metadataSectionRepository.saveAll(activeSections);

        for (int index = 0; index < sections.size(); index++) {
            MetadataProfileSaveRequest.MetadataSectionRequest section = sections.get(index);
            insertSection(profileId, sourceId, section, index);
        }
        return get(sourceId);
    }

    private MetadataProfile newProfile(Long sourceId) {
        MetadataProfile profile = new MetadataProfile();
        profile.setVideoSourceId(sourceId);
        profile.setProfileName("Video Source " + sourceId + " Metadata");
        profile.setDefaultStatus("N");
        profile.setUseStatus("Y");
        profile.setCreatedObjectType("U");
        profile.setCreatedObjectId(String.valueOf(sourceId));
        profile.setCreatedProgramId("METADATA_PROFILE_API");
        return profile;
    }

    private void endSection(MetadataSection section, Long sourceId) {
        section.setDataEndStatus("Y");
        section.setDataEndObjectType("U");
        section.setDataEndObjectId(String.valueOf(sourceId));
        section.setDataEndProgramId("METADATA_PROFILE_API");
        section.setDataEndTimestamp(java.time.LocalDateTime.now());
    }

    private void insertSection(Long profileId, Long sourceId,
                               MetadataProfileSaveRequest.MetadataSectionRequest section, int index) {
        if (section == null) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Metadata section id and title are required");
        }
        String sectionId = section.id();
        String sectionTitle = section.title();
        String sectionType = section.type();
        BigDecimal requestedInterval = section.refreshIntervalSec();
        Map<String, Object> mapping = section.mapping();
        String queryCode = section.queryId();
        if (sectionId == null || sectionId.isBlank() || sectionTitle == null || sectionTitle.isBlank()) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Metadata section id and title are required");
        }
        String type = sectionType == null ? "TEXT" : sectionType.toUpperCase(Locale.ROOT);
        if (!List.of("TEXT", "GRID", "CHART").contains(type)) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Unsupported metadata section type");
        }
        BigDecimal interval = requestedInterval == null
                ? BigDecimal.TEN
                : requestedInterval.setScale(1, RoundingMode.HALF_UP);
        if (interval.compareTo(new BigDecimal("0.1")) < 0 || interval.compareTo(new BigDecimal("3600.0")) > 0) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Metadata refresh interval must be between 0.1 and 3600 seconds");
        }
        String options;
        try {
            options = objectMapper.writeValueAsString(mapping == null ? Map.of() : mapping);
        } catch (JsonProcessingException error) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Metadata section mapping is invalid");
        }
        Long queryId = findQueryId(queryCode);
        MetadataSection metadataSection = new MetadataSection();
        metadataSection.setMetadataProfileId(profileId);
        metadataSection.setSectionCode(sectionId);
        metadataSection.setSectionTitle(sectionTitle);
        metadataSection.setSectionType(type);
        metadataSection.setTextDisplayMode("LABEL_VALUE".equalsIgnoreCase(section.textDisplayMode()) ? "LABEL_VALUE" : "FREE");
        metadataSection.setSortOrder(section.order() == null ? index : section.order());
        metadataSection.setVisibleStatus(Boolean.FALSE.equals(section.visible()) ? "N" : "Y");
        metadataSection.setMetadataQueryId(queryId);
        metadataSection.setRefreshIntervalSec(interval);
        metadataSection.setDefaultText(section.defaultText());
        metadataSection.setSectionOptions(options);
        metadataSection.setCreatedObjectType("U");
        metadataSection.setCreatedObjectId(String.valueOf(sourceId));
        metadataSection.setCreatedProgramId("METADATA_PROFILE_API");
        metadataSectionRepository.save(metadataSection);
    }

    private Long findQueryId(String queryCode) {
        if (queryCode == null || queryCode.isBlank()) return null;
        return jdbc.query("SELECT METADATA_QUERY_ID FROM TB_M26_METADATA_QUERY WHERE QUERY_CODE = :queryCode AND DATA_END_STATUS = 'N'",
                Map.of("queryCode", queryCode), rows -> rows.next() ? rows.getLong("METADATA_QUERY_ID") : null);
    }

    private Object parseOptions(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try { return objectMapper.readValue(json, Object.class); }
        catch (JsonProcessingException error) {
            throw new ApiException("METADATA_PROFILE_INVALID", "Stored metadata section options are invalid");
        }
    }
}
