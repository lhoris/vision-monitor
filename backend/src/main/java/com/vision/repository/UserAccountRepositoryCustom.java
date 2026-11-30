package com.vision.repository;

import com.vision.entity.UserAccount;

import java.util.List;
import java.util.Optional;

public interface UserAccountRepositoryCustom {
    Optional<UserAccount> findFirstActiveAdministrator();
    List<UserAccount> findAllActiveAdministrators();
    Optional<UserAccount> findFirstActiveAdministratorByDepartment(String department);
}

