package com.lagiism.database.service;

import com.lagiism.database.dto.DatabaseStatusDto;
import com.lagiism.database.dto.SqlPreviewDto;
import org.springframework.web.multipart.MultipartFile;

public interface DatabaseAdminService {
    DatabaseStatusDto getStatus();
    byte[] exportDump(String actorEmail);
    SqlPreviewDto previewSql(MultipartFile file);
    void restoreWithRollback(MultipartFile file, boolean confirmed, String actorEmail);
}