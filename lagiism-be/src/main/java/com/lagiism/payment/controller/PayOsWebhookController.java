package com.lagiism.payment.controller;

import com.lagiism.payment.service.PayOsService;
import com.lagiism.shared.ApiResponse;
import com.lagiism.user.dto.OrderDto;
import com.lagiism.user.service.UserProfileService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/public/payments/payos")
@RequiredArgsConstructor
public class PayOsWebhookController {

    private static final Logger log = LoggerFactory.getLogger(PayOsWebhookController.class);

    private final PayOsService payOsService;
    private final UserProfileService userProfileService;

    @PostMapping("/webhook")
    public ApiResponse<String> handleWebhook(@RequestBody JsonNode payload) {
        JsonNode data = payload.path("data");
        String signature = payload.path("signature").asString("");

        if (!payOsService.verifyWebhookSignature(data, signature)) {
            log.warn("Rejected PayOS webhook with invalid signature");
            return ApiResponse.error("Invalid PayOS webhook signature");
        }

        boolean success = payload.path("success").asBoolean(false);
        String code = payload.path("code").asString("");
        long payosOrderCode = data.path("orderCode").asLong(0L);

        if (success && "00".equals(code) && payosOrderCode > 0) {
            userProfileService.markOrderPaidByPayosCode(payosOrderCode);
        }
        return ApiResponse.ok("Webhook processed", "OK");
    }

    @PostMapping("/{orderCode}/sync")
    public ApiResponse<OrderDto> syncOrderPayment(@PathVariable String orderCode) {
        return ApiResponse.ok("Payment status synced", userProfileService.syncPaymentByOrderCode(orderCode));
    }

    @PostMapping("/{orderCode}/recreate")
    public ApiResponse<OrderDto> recreatePaymentQr(@PathVariable String orderCode) {
        return ApiResponse.ok("Payment QR recreated", userProfileService.recreatePaymentQr(orderCode));
    }
}
