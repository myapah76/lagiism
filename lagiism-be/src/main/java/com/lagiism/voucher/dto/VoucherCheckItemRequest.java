package com.lagiism.voucher.dto;

import java.util.List;

public record VoucherCheckItemRequest(
        String productSlug,
        String categoryCode,
        long unitPriceVnd,
        int quantity
) {}
