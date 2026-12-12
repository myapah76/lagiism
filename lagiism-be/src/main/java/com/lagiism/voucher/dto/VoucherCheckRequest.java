package com.lagiism.voucher.dto;

import java.util.List;

public record VoucherCheckRequest(
        String code,
        List<VoucherCheckItemRequest> items
) {}
