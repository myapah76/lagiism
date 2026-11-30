package com.lagiism.platform.dto;

import java.time.Instant;

public record OrderPlatformDto(
        Long id,
        String code,
        String name,
        boolean isDefault,
        boolean active,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt
) {}
