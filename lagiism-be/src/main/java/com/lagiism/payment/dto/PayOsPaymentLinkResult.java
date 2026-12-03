package com.lagiism.payment.dto;

import java.time.Instant;

public record PayOsPaymentLinkResult(
        long payosOrderCode,
        String checkoutUrl,
        String qrCode,
        String status,
        String accountName,
        String accountNumber,
        String bankBin,
        Instant expiredAt
) {}
