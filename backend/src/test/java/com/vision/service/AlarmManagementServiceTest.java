package com.vision.service;

import com.vision.dto.AlarmManagementDto;
import com.vision.entity.AlarmRule;
import com.vision.entity.Authorization;
import com.vision.entity.UserAccount;
import com.vision.entity.UserAuthorization;
import com.vision.exception.ApiException;
import com.vision.repository.AlarmRuleRepository;
import com.vision.repository.AlarmRuleUserRepository;
import com.vision.repository.AuthorizationRepository;
import com.vision.repository.UserAccountRepository;
import com.vision.repository.UserAuthorizationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AlarmManagementServiceTest {
    @Mock AlarmRuleRepository alarmRuleRepository;
    @Mock AlarmRuleUserRepository alarmRuleUserRepository;
    @Mock UserAccountRepository userRepository;
    @Mock AuthorizationRepository authorizationRepository;
    @Mock UserAuthorizationRepository userAuthorizationRepository;

    private AlarmManagementService service;

    @BeforeEach
    void setUp() {
        service = new AlarmManagementService(alarmRuleRepository, alarmRuleUserRepository, userRepository,
                authorizationRepository, userAuthorizationRepository);

        UserAccount admin = UserAccount.builder().id(1L).username("admin").name("관리자").build();
        UserAuthorization link = UserAuthorization.builder().userId(1L).authId(10L).build();
        link.setDataEndStatus("N");
        Authorization authorization = Authorization.builder().id(10L).code("ADMIN").build();
        authorization.setDataEndStatus("N");

        when(userRepository.findByUsernameIgnoreCase("admin")).thenReturn(Optional.of(admin));
        when(userAuthorizationRepository.findAllByUserIdAndDataEndStatus(1L, "N")).thenReturn(List.of(link));
        when(authorizationRepository.findById(10L)).thenReturn(Optional.of(authorization));
    }

    @Test
    void rejectsNegativeAndOverMaximumClipValues() {
        AlarmManagementDto.TypePolicyCreate negative = createRequest("MODEL", -1, 20);
        AlarmManagementDto.TypePolicyCreate overMaximum = createRequest("MODEL", 10_801, 20);

        assertThrows(ApiException.class, () -> service.createType("admin", negative));
        assertThrows(ApiException.class, () -> service.createType("admin", overMaximum));
    }

    @Test
    void keepsGeneralAlarmClipValuesAtZero() {
        AlarmManagementDto.TypePolicyCreate request = createRequest("GENERAL", 10, 20);

        assertThrows(ApiException.class, () -> service.createType("admin", request));
    }

    @Test
    void storesModelClipValuesAndReturnsThem() {
        when(alarmRuleRepository.existsByCodeIgnoreCaseAndDataEndStatus("MODEL_WARNING", "N")).thenReturn(false);
        when(alarmRuleRepository.save(any(AlarmRule.class))).thenAnswer(invocation -> {
            AlarmRule rule = invocation.getArgument(0);
            rule.setId(22L);
            return rule;
        });

        AlarmManagementDto.TypePolicy result = service.createType("admin", createRequest("MODEL", 10, 20));

        assertEquals(10, result.clipBeforeSeconds());
        assertEquals(20, result.clipAfterSeconds());
    }

    private AlarmManagementDto.TypePolicyCreate createRequest(String category, Integer before, Integer after) {
        return new AlarmManagementDto.TypePolicyCreate("MODEL_WARNING", "모델 경고", "모델 경고", "Model warning",
                "설명", category, "INDIVIDUAL", "{{message}}", null, null, null, before, after);
    }
}
