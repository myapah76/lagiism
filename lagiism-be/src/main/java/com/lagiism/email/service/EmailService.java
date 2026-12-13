package com.lagiism.email.service;

import com.lagiism.email.dto.SmtpConfigDto;
import com.lagiism.email.dto.UpdateSmtpConfigRequest;
import com.lagiism.user.entity.Order;

import java.util.Optional;

public interface EmailService {
    Optional<SmtpConfigDto> getConfig();
    SmtpConfigDto saveConfig(UpdateSmtpConfigRequest request, String actorEmail);
    void sendTestEmail(String toEmail);
    void sendPasswordResetOtp(String toEmail, String otpCode, int expiryMinutes);
    String renderOrderConfirmationHtml(Order order, String orderDetailUrl);
    void sendOrderCreatedEmail(Order order, String orderDetailUrl);
    void sendAdminOrderPaidNotification(Order order, String orderDetailUrl);
    String renderOrderCancelledHtml(Order order);
    void sendOrderCancelledEmail(Order order);
    void sendOrderCompletedEmail(Order order);
}
