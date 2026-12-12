package com.lagiism.voucher.dto;

import java.util.List;

public record VoucherCheckResponse(
        boolean valid,
        String code,
        String title,
        long discountVnd,
        String message,
        List<String> missingCategories
) {}
