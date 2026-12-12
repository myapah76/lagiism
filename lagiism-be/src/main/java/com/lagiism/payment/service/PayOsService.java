package com.lagiism.payment.service;

import com.lagiism.payment.dto.PayOsPaymentLinkResult;
import com.lagiism.user.entity.Order;
import tools.jackson.databind.JsonNode;

import java.util.Optional;

public interface PayOsService {
    boolean isConfigured();
    Optional<PayOsPaymentLinkResult> createPaymentLink(Order order);
    Optional<String> fetchPaymentStatus(long payosOrderCode);
    boolean cancelPaymentLink(long payosOrderCode, String reason);
    boolean verifyWebhookSignature(JsonNode dataNode, String providedSignature);
}