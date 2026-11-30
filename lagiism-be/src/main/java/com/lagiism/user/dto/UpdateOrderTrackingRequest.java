package com.lagiism.user.dto;

public record UpdateOrderTrackingRequest(
        String shippingCode,
        String trackingUrl
) {}
