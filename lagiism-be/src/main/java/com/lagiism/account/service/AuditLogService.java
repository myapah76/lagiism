package com.lagiism.account.service;

import com.lagiism.account.dto.AuditLogDto;

import java.util.List;

public interface AuditLogService {
    void record(String actorEmail, String action, String targetType, String targetId, String details);
    List<AuditLogDto> getRecentLogs();
}