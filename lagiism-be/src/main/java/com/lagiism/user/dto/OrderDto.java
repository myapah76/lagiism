package com.lagiism.user.dto;

import java.time.Instant;
import java.util.List;

public record OrderDto(
        Long id,
        String orderCode,
        Long userId,
        String userEmail,
        String status,
        String orderSource,
        String paymentMethod,
        String paymentStatus,
        Long payosOrderCode,
        String payosCheckoutUrl,
        String payosQrCode,
        String payosAccountName,
        String payosAccountNumber,
        String payosBankBin,
        Instant payosExpiredAt,
        Instant paidAt,
        long totalVnd,
        String recipientName,
        String recipientPhone,
        String recipientEmail,
        String publicAccessToken,
        String shippingAddress,
        String shippingCity,
        String note,
        String shippingCode,
        String trackingUrl,
        List<OrderItemDto> items,
        Instant createdAt
) {}
