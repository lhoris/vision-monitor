package com.vision.repository;

import com.vision.entity.UserAccount;
import com.vision.mapper.UserAccountMapper;
import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.Optional;

@RequiredArgsConstructor
class UserAccountRepositoryImpl implements UserAccountRepositoryCustom {
    private final UserAccountMapper userAccountMapper;

    @Override
    public Optional<UserAccount> findFirstActiveAdministrator() {
        return Optional.ofNullable(userAccountMapper.findFirstActiveAdministrator());
    }

    @Override
    public List<UserAccount> findAllActiveAdministrators() {
        return userAccountMapper.findAllActiveAdministrators();
    }

    @Override
    public Optional<UserAccount> findFirstActiveAdministratorByDepartment(String department) {
        return Optional.ofNullable(userAccountMapper.findFirstActiveAdministratorByDepartment(department));
    }
}

