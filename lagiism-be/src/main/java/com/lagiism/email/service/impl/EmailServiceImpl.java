package com.lagiism.email.service.impl;

import com.lagiism.email.service.*;

import com.lagiism.account.service.AuditLogService;
import com.lagiism.cms.repository.SiteSettingRepository;
import com.lagiism.email.dto.SmtpConfigDto;
import com.lagiism.email.dto.UpdateSmtpConfigRequest;
import com.lagiism.email.entity.SmtpConfig;
import com.lagiism.email.mapper.SmtpConfigMapper;
import com.lagiism.email.repository.SmtpConfigRepository;
import com.lagiism.shared.BadRequestException;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EmailServiceImpl implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailServiceImpl.class);
    private static final String LOGO_CID = "lagiism-logo";
    private static final String LOGO_CLASSPATH = "static/email/lagiism-logo.png";

    private final SmtpConfigRepository smtpConfigRepository;
    private final SiteSettingRepository siteSettingRepository;
    private final AesGcmCryptoService cryptoService;
    private final TemplateEngine templateEngine;
    private final AuditLogService auditLogService;
    private final SmtpConfigMapper smtpConfigMapper;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Value("${app.mail.order-paid-notify-email:nbamoxic@gmail.com}")
    private String orderPaidNotifyEmail;

    @Transactional(readOnly = true)
    public Optional<SmtpConfigDto> getConfig() {
        return smtpConfigRepository.findTopByOrderByIdAsc().map(smtpConfigMapper::toDto);
    }

    @Transactional
    public SmtpConfigDto saveConfig(UpdateSmtpConfigRequest request, String actorEmail) {
        SmtpConfig config = smtpConfigRepository.findTopByOrderByIdAsc().orElseGet(SmtpConfig::new);
        smtpConfigMapper.applyRequest(config, request);
        if (request.password() != null && !request.password().isBlank()) {
            config.setEncryptedPassword(cryptoService.encrypt(request.password()));
        } else if (config.getEncryptedPassword() == null || config.getEncryptedPassword().isBlank()) {
            throw new BadRequestException("SMTP password is required for initial configuration");
        }

        SmtpConfig saved = smtpConfigRepository.save(config);
        auditLogService.record(actorEmail, "SMTP_CONFIG_UPDATED", "SMTP_CONFIG", String.valueOf(saved.getId()),
                "Updated SMTP host=" + saved.getHost() + ", enabled=" + saved.isEnabled());
        return smtpConfigMapper.toDto(saved);
    }

    public void sendTestEmail(String toEmail) {
        SmtpConfig config = smtpConfigRepository.findTopByOrderByIdAsc()
                .orElseThrow(() -> new BadRequestException("SMTP configuration has not been saved yet"));
        JavaMailSenderImpl mailSender = buildMailSender(config);
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(toEmail.trim());
            helper.setSubject("LAGIISM // SMTP Connection Test");
            helper.setText("<p>LAGIISM dynamic SMTP configuration is working properly.</p>", true);
            mailSender.send(message);
        } catch (Exception e) {
            log.error("SMTP test email failed for {}", toEmail, e);
            throw new BadRequestException("SMTP test failed: " + e.getMessage());
        }
    }

    public void sendPasswordResetOtp(String toEmail, String otpCode, int expiryMinutes) {
        Optional<SmtpConfig> configOpt = smtpConfigRepository.findTopByOrderByIdAsc();
        if (configOpt.isEmpty() || !configOpt.get().isEnabled()) {
            log.warn("SMTP is not configured or disabled; skipping OTP email dispatch for {}", toEmail);
            return;
        }

        SmtpConfig config = configOpt.get();
        JavaMailSenderImpl mailSender = buildMailSender(config);

        Context ctx = new Context();
        ctx.setVariable("otpCode", otpCode);
        ctx.setVariable("expiryMinutes", expiryMinutes);
        String htmlBody = templateEngine.process("email/otp-reset", ctx);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(toEmail);
            helper.setSubject("LAGIISM // Admin Password Recovery Code");
            helper.setText(htmlBody, true);
            mailSender.send(message);
        } catch (Exception e) {
            log.error("Failed to send OTP email to {}", toEmail, e);
            throw new BadRequestException("Unable to send recovery email. Please verify SMTP settings.");
        }
    }

    public String renderOrderConfirmationHtml(Order order, String orderDetailUrl) {
        String customLogoUrl = resolvePublicLogoUrl();
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        return templateEngine.process("email/order-created", ctx);
    }

    public void sendOrderCreatedEmail(Order order, String orderDetailUrl) {
        String toEmail = resolveOrderEmail(order);
        if (toEmail == null) {
            return;
        }
        Optional<SmtpConfig> configOpt = smtpConfigRepository.findTopByOrderByIdAsc();
        if (configOpt.isEmpty() || !configOpt.get().isEnabled()) {
            log.warn("SMTP is not configured or disabled; skipping order-created email for {}", order.getOrderCode());
            return;
        }

        SmtpConfig config = configOpt.get();
        JavaMailSenderImpl mailSender = buildMailSender(config);
        String customLogoUrl = resolvePublicLogoUrl();
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        String htmlBody = templateEngine.process("email/order-created", ctx);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_RELATED, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(toEmail);
            helper.setSubject("Xác nhận đơn hàng #" + order.getOrderCode() + " — LAGIISM");
            helper.setText(htmlBody, true);
            attachInlineLogoIfNeeded(helper, customLogoUrl);
            mailSender.send(message);
            log.info("Sent order-created email to {} for order {}", toEmail, order.getOrderCode());
        } catch (Exception e) {
            log.error("Failed to send order-created email to {} for order {}: {}", toEmail, order.getOrderCode(), e.getMessage());
        }
    }

    @Override
    public void sendAdminOrderPaidNotification(Order order, String orderDetailUrl) {
        if (order == null) {
            return;
        }
        // Admin paid-order alert emails are ONLY sent for customer Website orders (never manual Instagram/Admin orders)
        if (!"WEBSITE".equalsIgnoreCase(order.getOrderSource())) {
            log.debug("Skipping admin paid-order alert for non-WEBSITE order {} (source={})",
                    order.getOrderCode(), order.getOrderSource());
            return;
        }
        String rawTargets = siteSettingRepository.findBySettingKey("order_paid_notify_email")
                .map(s -> s.getSettingValue() != null ? s.getSettingValue().trim() : "")
                .filter(s -> !s.isBlank())
                .orElse(orderPaidNotifyEmail != null ? orderPaidNotifyEmail.trim() : "");
        String[] recipients = Arrays.stream(rawTargets.split("[,;]+"))
                .map(String::trim)
                .filter(email -> !email.isBlank() && email.contains("@"))
                .distinct()
                .toArray(String[]::new);
        if (recipients.length == 0) {
            return;
        }
        Optional<SmtpConfig> configOpt = smtpConfigRepository.findTopByOrderByIdAsc();
        if (configOpt.isEmpty() || !configOpt.get().isEnabled()) {
            log.warn("SMTP is not configured or disabled; skipping admin paid notification for {}", order.getOrderCode());
            return;
        }

        SmtpConfig config = configOpt.get();
        JavaMailSenderImpl mailSender = buildMailSender(config);
        String customLogoUrl = resolvePublicLogoUrl();
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        String baseUrl = frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173";
        ctx.setVariable("adminOrdersUrl", baseUrl + "/admin/orders");
        ctx.setVariable("orderSource", order.getOrderSource() != null ? order.getOrderSource() : "WEBSITE");
        ctx.setVariable("paymentStatus", order.getPaymentStatus() != null ? order.getPaymentStatus() : "PAID");
        ctx.setVariable("recipientName", order.getRecipientName() != null ? order.getRecipientName().trim() : "Khách hàng");
        ctx.setVariable("customerEmail", resolveOrderEmail(order));
        ctx.setVariable("orderNote", order.getNote());
        ctx.setVariable("hasDiscount", order.getDiscountVnd() > 0);
        String htmlBody = templateEngine.process("email/admin-order-paid-alert", ctx);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_RELATED, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(recipients);
            String recipientLabel = order.getRecipientName() != null && !order.getRecipientName().isBlank()
                    ? " — " + order.getRecipientName().trim()
                    : "";
            helper.setSubject("[LAGIISM ADMIN] Đơn Website mới đã thanh toán #" + order.getOrderCode() + recipientLabel);
            helper.setText(htmlBody, true);
            attachInlineLogoIfNeeded(helper, customLogoUrl);
            mailSender.send(message);
            log.info("Sent admin paid-order alert to {} for WEBSITE order {}", String.join(", ", recipients), order.getOrderCode());
        } catch (Exception e) {
            log.error("Failed to send admin paid-order alert to {} for order {}: {}",
                    String.join(", ", recipients), order.getOrderCode(), e.getMessage());
        }
    }

    public String renderOrderCancelledHtml(Order order) {
        String customLogoUrl = resolvePublicLogoUrl();
        String orderDetailUrl = buildPublicOrderUrl(order);
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        return templateEngine.process("email/order-cancelled", ctx);
    }

    public void sendOrderCancelledEmail(Order order) {
        String toEmail = resolveOrderEmail(order);
        if (toEmail == null) {
            return;
        }
        Optional<SmtpConfig> configOpt = smtpConfigRepository.findTopByOrderByIdAsc();
        if (configOpt.isEmpty() || !configOpt.get().isEnabled()) {
            log.warn("SMTP is not configured or disabled; skipping order-cancelled email for {}", order.getOrderCode());
            return;
        }

        SmtpConfig config = configOpt.get();
        JavaMailSenderImpl mailSender = buildMailSender(config);
        String customLogoUrl = resolvePublicLogoUrl();
        String orderDetailUrl = buildPublicOrderUrl(order);
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        String htmlBody = templateEngine.process("email/order-cancelled", ctx);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_RELATED, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(toEmail);
            helper.setSubject("Thông báo hủy đơn hàng #" + order.getOrderCode() + " — LAGIISM");
            helper.setText(htmlBody, true);
            attachInlineLogoIfNeeded(helper, customLogoUrl);
            mailSender.send(message);
            log.info("Sent order-cancelled email to {} for order {}", toEmail, order.getOrderCode());
        } catch (Exception e) {
            log.error("Failed to send order-cancelled email to {} for order {}: {}", toEmail, order.getOrderCode(), e.getMessage());
        }
    }

    public void sendOrderCompletedEmail(Order order) {
        String toEmail = resolveOrderEmail(order);
        if (toEmail == null) {
            return;
        }
        Optional<SmtpConfig> configOpt = smtpConfigRepository.findTopByOrderByIdAsc();
        if (configOpt.isEmpty() || !configOpt.get().isEnabled()) {
            log.warn("SMTP is not configured or disabled; skipping order-completed email for {}", order.getOrderCode());
            return;
        }

        SmtpConfig config = configOpt.get();
        JavaMailSenderImpl mailSender = buildMailSender(config);
        String customLogoUrl = resolvePublicLogoUrl();
        String orderDetailUrl = buildPublicOrderUrl(order);
        Context ctx = buildOrderEmailContext(order, orderDetailUrl, customLogoUrl);
        String htmlBody = templateEngine.process("email/order-completed", ctx);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, MimeMessageHelper.MULTIPART_MODE_RELATED, StandardCharsets.UTF_8.name());
            helper.setFrom(config.getFromEmail(), config.getFromName());
            helper.setTo(toEmail);
            helper.setSubject("Đơn hàng hoàn tất #" + order.getOrderCode() + " — LAGIISM");
            helper.setText(htmlBody, true);
            attachInlineLogoIfNeeded(helper, customLogoUrl);
            mailSender.send(message);
            log.info("Sent order-completed email to {} for order {}", toEmail, order.getOrderCode());
        } catch (Exception e) {
            log.error("Failed to send order-completed email to {} for order {}: {}", toEmail, order.getOrderCode(), e.getMessage());
        }
    }

    private void attachInlineLogoIfNeeded(MimeMessageHelper helper, String customLogoUrl) {
        if (customLogoUrl != null) {
            return;
        }
        try {
            ClassPathResource logoResource = new ClassPathResource(LOGO_CLASSPATH);
            if (logoResource.exists()) {
                helper.addInline(LOGO_CID, logoResource, "image/png");
            }
        } catch (Exception e) {
            log.warn("Could not attach inline LAGIISM logo: {}", e.getMessage());
        }
    }

    private String resolvePublicLogoUrl() {
        return siteSettingRepository.findBySettingKey("brand_logo_url")
                .map(s -> s.getSettingValue() != null ? s.getSettingValue().trim() : "")
                .filter(this::isPublicHttpsUrl)
                .orElse(null);
    }

    private String resolveSupportEmail() {
        return siteSettingRepository.findBySettingKey("contact_email")
                .map(s -> s.getSettingValue() != null ? s.getSettingValue().trim() : "")
                .filter(s -> !s.isBlank())
                .orElse("studio@lagiism.com");
    }

    private String buildPublicOrderUrl(Order order) {
        if (order == null || order.getPublicAccessToken() == null || order.getPublicAccessToken().isBlank()) {
            return null;
        }
        String baseUrl = frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173";
        return baseUrl + "/order/" + order.getOrderCode() + "?token=" + order.getPublicAccessToken();
    }

    private String resolveOrderEmail(Order order) {
        if (order == null) {
            return null;
        }
        if (order.getRecipientEmail() != null && !order.getRecipientEmail().isBlank()) {
            return order.getRecipientEmail().trim();
        }
        if (order.getUser() != null && order.getUser().getEmail() != null && !order.getUser().getEmail().isBlank()) {
            return order.getUser().getEmail().trim();
        }
        return null;
    }

    private Context buildOrderEmailContext(Order order, String orderDetailUrl, String customLogoUrl) {
        String address = order.getShippingAddress();
        if (order.getShippingCity() != null && !order.getShippingCity().isBlank()) {
            address = address + ", " + order.getShippingCity();
        }

        String sanitizedName = sanitizeCustomerName(order.getRecipientName());
        String customerNameVi = sanitizedName != null ? sanitizedName : "Quý khách";
        String customerNameEn = sanitizedName != null ? sanitizedName : "Valued Customer";

        long subtotal = 0L;
        List<Map<String, Object>> itemRows = new ArrayList<>();
        for (OrderItem item : order.getItems()) {
            long lineTotal = item.getUnitPriceVnd() * item.getQuantity();
            subtotal += lineTotal;
            String variantLine = (item.getColorName() != null && !item.getColorName().isBlank())
                    ? item.getColorName().trim() + " · Size " + item.getSize()
                    : "Size " + item.getSize();
            boolean hasPublicImg = isPublicHttpsUrl(item.getImageUrl());

            Map<String, Object> row = new HashMap<>();
            row.put("name", item.getProductName());
            row.put("variantLine", variantLine);
            row.put("quantity", item.getQuantity());
            row.put("unitPrice", formatVnd(item.getUnitPriceVnd()));
            row.put("lineTotal", formatVnd(lineTotal));
            row.put("imageUrl", hasPublicImg ? item.getImageUrl().trim() : null);
            row.put("hasPublicImage", hasPublicImg);
            itemRows.add(row);
        }

        long discount = order.getDiscountVnd() > 0
                ? order.getDiscountVnd()
                : Math.max(0L, subtotal - order.getTotalVnd());
        String shippingFeeLabel = order.getTotalVnd() >= 1_000_000L
                ? "Miễn phí / Free"
                : "Theo đơn vị vận chuyển / Standard";

        String paymentMethod = order.getPaymentMethod() != null ? order.getPaymentMethod().trim().toUpperCase() : "BANK";
        String paymentStatus = order.getPaymentStatus() != null ? order.getPaymentStatus().trim().toUpperCase() : "PENDING";
        String orderStatus = order.getStatus() != null ? order.getStatus().trim().toUpperCase() : "PENDING";

        String paymentMethodLabel = "COD".equals(paymentMethod)
                ? "Thanh toán khi nhận hàng (COD) / Cash on Delivery"
                : "Chuyển khoản ngân hàng / Bank Transfer";

        String paymentStatusLabel = switch (paymentStatus) {
            case "PAID" -> "Đã thanh toán / Paid";
            case "CANCELLED", "EXPIRED" -> "Đã hủy / Cancelled";
            default -> "Chờ xác nhận thanh toán / Awaiting Payment Confirmation";
        };

        String orderStatusLabel = switch (orderStatus) {
            case "CONFIRMED" -> "Đã xác nhận / Confirmed";
            case "SHIPPING" -> "Đang giao hàng / Shipped";
            case "DELIVERED" -> "Đã giao thành công / Delivered";
            case "CANCELLED" -> "Đã hủy / Cancelled";
            default -> "Đang chờ xác nhận / Pending";
        };

        String statusMessageVi;
        String statusMessageEn;
        if ("PENDING".equals(orderStatus) && !"PAID".equals(paymentStatus) && !"COD".equals(paymentMethod)) {
            statusMessageVi = "LAGIISM đã tiếp nhận đơn hàng của bạn. Đơn hàng đang chờ xác nhận thanh toán; bạn có thể truy cập trang chi tiết đơn hàng bên dưới để hoàn tất chuyển khoản và theo dõi trạng thái.";
            statusMessageEn = "We have received your order. It is currently awaiting payment confirmation; you can open your order page below to complete payment and track its status.";
        } else if ("CONFIRMED".equals(orderStatus)) {
            statusMessageVi = "LAGIISM đã tiếp nhận và xác nhận đơn hàng của bạn. Chúng tôi đang chuẩn bị sản phẩm và sẽ cập nhật mã vận đơn khi bàn giao vận chuyển.";
            statusMessageEn = "We have received and confirmed your order. Our studio is preparing your items and will share tracking details once dispatched.";
        } else {
            statusMessageVi = "LAGIISM đã tiếp nhận đơn hàng của bạn và đang tiến hành xử lý. Bạn có thể xem chi tiết đơn hàng và theo dõi trạng thái bất cứ lúc nào.";
            statusMessageEn = "We have received your order and it is now being processed. You can visit your order page anytime to review your purchase and track its current status.";
        }

        String storeUrl = (frontendUrl != null && isPublicHttpsUrl(frontendUrl))
                ? frontendUrl.replaceAll("/+$", "")
                : null;

        String estimatedDeliveryText = (order.getEstimatedDeliveryText() != null
                && !order.getEstimatedDeliveryText().isBlank())
                ? order.getEstimatedDeliveryText().trim()
                : resolveDefaultDeliveryText();

        Context ctx = new Context();
        ctx.setVariable("logoSrc", customLogoUrl != null ? customLogoUrl : "cid:" + LOGO_CID);
        ctx.setVariable("orderCode", order.getOrderCode());
        ctx.setVariable("customerNameVi", customerNameVi);
        ctx.setVariable("customerNameEn", customerNameEn);
        ctx.setVariable("statusMessageVi", statusMessageVi);
        ctx.setVariable("statusMessageEn", statusMessageEn);
        ctx.setVariable("orderDetailUrl", orderDetailUrl);
        ctx.setVariable("storeUrl", storeUrl);
        ctx.setVariable("supportEmail", resolveSupportEmail());
        ctx.setVariable("recipientPhone", order.getRecipientPhone());
        ctx.setVariable("shippingAddress", address);
        ctx.setVariable("paymentMethodLabel", paymentMethodLabel);
        ctx.setVariable("paymentStatusLabel", paymentStatusLabel);
        ctx.setVariable("orderStatusLabel", orderStatusLabel);
        ctx.setVariable("shippingCode", order.getShippingCode());
        ctx.setVariable("trackingUrl", order.getTrackingUrl());
        ctx.setVariable("estimatedDeliveryText", estimatedDeliveryText);
        ctx.setVariable("hasPreOrder", order.isHasPreOrder());
        ctx.setVariable("voucherCode", order.getVoucherCode());
        ctx.setVariable("items", itemRows);
        ctx.setVariable("subtotalFormatted", formatVnd(subtotal));
        ctx.setVariable("discountFormatted", discount > 0 ? "-" + formatVnd(discount) : formatVnd(0L));
        ctx.setVariable("shippingFeeLabel", shippingFeeLabel);
        ctx.setVariable("totalFormatted", formatVnd(order.getTotalVnd()));
        return ctx;
    }

    private String resolveDefaultDeliveryText() {
        String min = siteSettingRepository.findBySettingKey("delivery_standard_min_days")
                .map(s -> s.getSettingValue().trim()).orElse("2");
        String max = siteSettingRepository.findBySettingKey("delivery_standard_max_days")
                .map(s -> s.getSettingValue().trim()).orElse("4");
        return min + "–" + max + " ngày làm việc / " + min + "–" + max + " business days";
    }

    private String sanitizeCustomerName(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return null;
        }
        String trimmed = rawName.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.contains("super admin")
                || lower.contains("administrator")
                || lower.equals("admin")
                || lower.contains("lagiism admin")
                || lower.contains("staff")
                || lower.equals("system")) {
            return null;
        }
        return trimmed;
    }

    private boolean isPublicHttpsUrl(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        String lower = url.trim().toLowerCase(Locale.ROOT);
        return lower.startsWith("https://")
                && !lower.contains("localhost")
                && !lower.contains("127.0.0.1");
    }

    private String formatVnd(long amount) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        return nf.format(amount) + " ₫";
    }

    private JavaMailSenderImpl buildMailSender(SmtpConfig config) {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(config.getHost());
        sender.setPort(config.getPort());
        sender.setUsername(config.getUsername());
        sender.setPassword(cryptoService.decrypt(config.getEncryptedPassword()));

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", String.valueOf(config.isUseTls()));
        props.put("mail.smtp.ssl.enable", String.valueOf(config.isUseSsl()));
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        props.put("mail.smtp.writetimeout", "10000");
        return sender;
    }
}
