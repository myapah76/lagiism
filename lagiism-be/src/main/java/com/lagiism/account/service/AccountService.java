package com.lagiism.account.service;

import com.lagiism.account.dto.AccountDto;
import com.lagiism.account.dto.CreateAccountRequest;
import com.lagiism.account.dto.UpdateAccountRequest;

import java.util.List;

public interface AccountService {
    List<AccountDto> listAll(String query);
    AccountDto create(CreateAccountRequest request, String actorEmail);
    AccountDto update(Long id, UpdateAccountRequest request, String actorEmail);
    void delete(Long id, String actorEmail);
}