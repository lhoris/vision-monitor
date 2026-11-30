package com.vision.repository;

public interface AlarmLogRepositoryCustom {
    int claimApp(Long id);
    int claimEmail(Long id);
    int claimTeams(Long id);
    int markAppSent(Long id);
    int markAppFailed(Long id);
    int markEmailFailed(Long id);
    int markEmailSent(Long id);
    int markTeamsFailed(Long id);
}

