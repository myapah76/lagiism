package com.lagiism.voucher.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public record SaveVoucherRequest(
        @NotBlank(message = "Voucher code is required")
        @Size(max = 40, message = "Voucher code must be at most 40 characters")
        String code,

        @NotBlank(message = "Voucher title is required")
        @Size(max = 160, message = "Voucher title must be at most 160 characters")
        String title,

        String description,

        String discountType,

        @Min(value = 1, message = "Discount value must be greater than 0")
        long discountValue,

        Long maxDiscountVnd,

        @Min(value = 0, message = "Minimum order must be 0 or greater")
        long minOrderVnd,

        List<String> requiredCategories,

        boolean isPublic,

        boolean active,

        Integer usageLimit,

        Instant startsAt,

        Instant expiresAt
) {}
