package com.lagiism.payment.dto;

public record PayOsPaymentLinkResult(
        long payosOrderCode,
        String checkoutUrl,
        String qrCode,
        String status
) {}
