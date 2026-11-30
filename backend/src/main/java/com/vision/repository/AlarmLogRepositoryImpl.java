package com.vision.repository;

import com.vision.mapper.AlarmLogMapper;
import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
class AlarmLogRepositoryImpl implements AlarmLogRepositoryCustom {
    private final AlarmLogMapper alarmLogMapper;

    @Override public int claimApp(Long id) { return alarmLogMapper.claimApp(id); }
    @Override public int claimEmail(Long id) { return alarmLogMapper.claimEmail(id); }
    @Override public int claimTeams(Long id) { return alarmLogMapper.claimTeams(id); }
    @Override public int markAppSent(Long id) { return alarmLogMapper.markAppSent(id); }
    @Override public int markAppFailed(Long id) { return alarmLogMapper.markAppFailed(id); }
    @Override public int markEmailFailed(Long id) { return alarmLogMapper.markEmailFailed(id); }
    @Override public int markEmailSent(Long id) { return alarmLogMapper.markEmailSent(id); }
    @Override public int markTeamsFailed(Long id) { return alarmLogMapper.markTeamsFailed(id); }
}

