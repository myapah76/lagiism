package com.lagiism.voucher.dto;

import java.time.Instant;
import java.util.List;

public record VoucherDto(
        Long id,
        String code,
        String title,
        String description,
        String discountType,
        long discountValue,
        Long maxDiscountVnd,
        long minOrderVnd,
        List<String> requiredCategories,
        boolean isPublic,
        boolean active,
        Integer usageLimit,
        int usedCount,
        Instant startsAt,
        Instant expiresAt,
        Instant createdAt
) {}
