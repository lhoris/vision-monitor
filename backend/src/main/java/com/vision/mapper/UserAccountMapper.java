package com.vision.mapper;

import com.vision.entity.UserAccount;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface UserAccountMapper {
    UserAccount findFirstActiveAdministrator();
    List<UserAccount> findAllActiveAdministrators();
    UserAccount findFirstActiveAdministratorByDepartment(@Param("department") String department);
}

