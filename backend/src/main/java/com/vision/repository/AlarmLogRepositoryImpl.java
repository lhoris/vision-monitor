package com.vision.repository;

import com.vision.entity.AlarmLog;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
class AlarmLogRepositoryImpl implements AlarmLogRepositoryCustom {
    private final EntityManager entityManager;

    @Override public int claimApp(Long id) {
        return transition(id, "PENDING", "PROCESSING", Channel.APP);
    }

    @Override public int claimEmail(Long id) {
        return transition(id, "PENDING", "PROCESSING", Channel.EMAIL);
    }

    @Override public int claimTeams(Long id) {
        return transition(id, "PENDING", "PROCESSING", Channel.TEAMS);
    }

    @Override public int markAppSent(Long id) {
        return transition(id, "PROCESSING", "SENT", Channel.APP);
    }

    @Override public int markAppFailed(Long id) {
        return transition(id, "PROCESSING", "FAILED", Channel.APP);
    }

    @Override public int markEmailFailed(Long id) {
        return transition(id, "PROCESSING", "FAILED", Channel.EMAIL);
    }

    @Override public int markEmailSent(Long id) {
        return transition(id, "PROCESSING", "SENT", Channel.EMAIL);
    }

    @Override public int markTeamsFailed(Long id) {
        return transition(id, "PROCESSING", "FAILED", Channel.TEAMS);
    }

    private int transition(Long id, String expected, String target, Channel channel) {
        if (id == null) return 0;
        AlarmLog alarm = entityManager.find(AlarmLog.class, id, LockModeType.PESSIMISTIC_WRITE);
        if (alarm == null || !expected.equals(channel.status(alarm))) return 0;
        channel.setStatus(alarm, target);
        entityManager.flush();
        return 1;
    }

    private enum Channel {
        APP {
            @Override String status(AlarmLog alarm) { return alarm.getAppStatus(); }
            @Override void setStatus(AlarmLog alarm, String status) { alarm.setAppStatus(status); }
        },
        EMAIL {
            @Override String status(AlarmLog alarm) { return alarm.getEmailStatus(); }
            @Override void setStatus(AlarmLog alarm, String status) { alarm.setEmailStatus(status); }
        },
        TEAMS {
            @Override String status(AlarmLog alarm) { return alarm.getTeamsStatus(); }
            @Override void setStatus(AlarmLog alarm, String status) { alarm.setTeamsStatus(status); }
        };

        abstract String status(AlarmLog alarm);
        abstract void setStatus(AlarmLog alarm, String status);
    }
}

