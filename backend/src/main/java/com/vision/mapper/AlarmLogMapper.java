package com.vision.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface AlarmLogMapper {
    int claimApp(@Param("id") Long id);
    int claimEmail(@Param("id") Long id);
    int claimTeams(@Param("id") Long id);
    int markAppSent(@Param("id") Long id);
    int markAppFailed(@Param("id") Long id);
    int markEmailFailed(@Param("id") Long id);
    int markEmailSent(@Param("id") Long id);
    int markTeamsFailed(@Param("id") Long id);
}

