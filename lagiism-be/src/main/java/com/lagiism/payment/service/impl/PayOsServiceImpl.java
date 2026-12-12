package com.lagiism.payment.service.impl;

import com.lagiism.payment.service.*;

import com.lagiism.payment.config.PayOsProperties;
import com.lagiism.payment.dto.PayOsPaymentLinkResult;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class PayOsServiceImpl implements PayOsService {

    private static final Logger log = LoggerFactory.getLogger(PayOsServiceImpl.class);

    private final PayOsProperties properties;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public boolean isConfigured() {
        return properties.isConfigured();
    }

    public Optional<PayOsPaymentLinkResult> createPaymentLink(Order order) {
        if (!properties.isConfigured()) {
            log.warn("PayOS credentials are not configured; skipping payment link creation for order {}", order.getOrderCode());
            return Optional.empty();
        }
        if (order.getTotalVnd() <= 0) {
            log.warn("Skipping PayOS payment link for non-positive amount on order {}", order.getOrderCode());
            return Optional.empty();
        }

        long payosOrderCode = generatePayOsOrderCode();
        long amount = order.getTotalVnd();
        long expirySeconds = Math.max(60L, properties.getQrExpirySeconds());
        Instant expiresAt = Instant.now().plusSeconds(expirySeconds);
        // PayOS limits description to 25 chars for non-linked bank accounts
        String description = sanitizeDescription(order.getOrderCode());
        String returnUrl = properties.getReturnUrl();
        String cancelUrl = properties.getCancelUrl();

        String signatureData = "amount=" + amount
                + "&cancelUrl=" + cancelUrl
                + "&description=" + description
                + "&orderCode=" + payosOrderCode
                + "&returnUrl=" + returnUrl;
        String signature = hmacSha256Hex(signatureData, properties.getChecksumKey());

        List<Map<String, Object>> items = new ArrayList<>();
        for (OrderItem item : order.getItems()) {
            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("name", item.getProductName() + " (" + item.getSize() + ")");
            itemMap.put("quantity", item.getQuantity());
            itemMap.put("price", item.getUnitPriceVnd());
            items.add(itemMap);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("orderCode", payosOrderCode);
        body.put("amount", amount);
        body.put("description", description);
        body.put("buyerName", order.getRecipientName());
        body.put("buyerPhone", order.getRecipientPhone());
        if (order.getUser() != null && order.getUser().getEmail() != null) {
            body.put("buyerEmail", order.getUser().getEmail());
        }
        body.put("buyerAddress", order.getShippingAddress());
        body.put("items", items);
        body.put("cancelUrl", cancelUrl);
        body.put("returnUrl", returnUrl);
        body.put("expiredAt", expiresAt.getEpochSecond());
        body.put("signature", signature);

        try {
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/v2/payment-requests"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("x-client-id", properties.getClientId().trim())
                    .header("x-api-key", properties.getApiKey().trim())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            JsonNode root = objectMapper.readTree(response.body());
            String code = root.path("code").asString("");
            JsonNode data = root.path("data");

            if (response.statusCode() >= 200 && response.statusCode() < 300 && "00".equals(code) && !data.isMissingNode() && !data.isNull()) {
                String checkoutUrl = data.path("checkoutUrl").asString(null);
                String qrCode = data.path("qrCode").asString(null);
                String status = data.path("status").asString("PENDING");
                String accountName = data.path("accountName").asString(null);
                String accountNumber = data.path("accountNumber").asString(null);
                String bankBin = data.path("bin").asString(null);
                return Optional.of(new PayOsPaymentLinkResult(
                        payosOrderCode, checkoutUrl, qrCode, status, accountName, accountNumber, bankBin, expiresAt));
            }

            log.error("PayOS createPaymentLink failed for order {}: HTTP {}, code={}, desc={}",
                    order.getOrderCode(), response.statusCode(), code, root.path("desc").asString(""));
            return Optional.empty();
        } catch (Exception e) {
            log.error("PayOS createPaymentLink error for order {}: {}", order.getOrderCode(), e.getMessage());
            return Optional.empty();
        }
    }

    public Optional<String> fetchPaymentStatus(long payosOrderCode) {
        if (!properties.isConfigured()) {
            return Optional.empty();
        }
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/v2/payment-requests/" + payosOrderCode))
                    .timeout(Duration.ofSeconds(15))
                    .header("x-client-id", properties.getClientId().trim())
                    .header("x-api-key", properties.getApiKey().trim())
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            JsonNode root = objectMapper.readTree(response.body());
            if (response.statusCode() >= 200 && response.statusCode() < 300 && "00".equals(root.path("code").asString(""))) {
                String status = root.path("data").path("status").asString(null);
                return Optional.ofNullable(status).map(String::toUpperCase);
            }
            log.warn("PayOS status check for {} returned code={}, desc={}",
                    payosOrderCode, root.path("code").asString(""), root.path("desc").asString(""));
            return Optional.empty();
        } catch (Exception e) {
            log.error("PayOS status check error for {}: {}", payosOrderCode, e.getMessage());
            return Optional.empty();
        }
    }

    @Override
    public boolean cancelPaymentLink(long payosOrderCode, String reason) {
        if (!properties.isConfigured() || payosOrderCode <= 0) {
            return false;
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("cancellationReason",
                    (reason != null && !reason.isBlank()) ? reason.trim() : "Payment QR expired or cancelled");
            String jsonBody = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getBaseUrl() + "/v2/payment-requests/" + payosOrderCode + "/cancel"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/json")
                    .header("x-client-id", properties.getClientId().trim())
                    .header("x-api-key", properties.getApiKey().trim())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            JsonNode root = objectMapper.readTree(response.body());
            String code = root.path("code").asString("");
            if (response.statusCode() >= 200 && response.statusCode() < 300 && "00".equals(code)) {
                log.info("Cancelled PayOS payment link {} (reason={})", payosOrderCode, reason);
                return true;
            }
            log.warn("PayOS cancelPaymentLink for {} returned HTTP {}, code={}, desc={}",
                    payosOrderCode, response.statusCode(), code, root.path("desc").asString(""));
            return false;
        } catch (Exception e) {
            log.error("PayOS cancelPaymentLink error for {}: {}", payosOrderCode, e.getMessage());
            return false;
        }
    }

    public boolean verifyWebhookSignature(JsonNode dataNode, String providedSignature) {
        if (!properties.isConfigured() || dataNode == null || dataNode.isNull() || providedSignature == null || providedSignature.isBlank()) {
            return false;
        }
        TreeMap<String, String> sorted = new TreeMap<>();
        Iterator<String> names = dataNode.propertyNames().iterator();
        while (names.hasNext()) {
            String key = names.next();
            JsonNode val = dataNode.get(key);
            sorted.put(key, stringifyWebhookValue(val));
        }
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> entry : sorted.entrySet()) {
            if (!sb.isEmpty()) {
                sb.append('&');
            }
            sb.append(entry.getKey()).append('=').append(entry.getValue());
        }
        String expected = hmacSha256Hex(sb.toString(), properties.getChecksumKey());
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                providedSignature.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8)
        );
    }

    private String stringifyWebhookValue(JsonNode val) {
        if (val == null || val.isNull() || val.isMissingNode()) {
            return "";
        }
        if (val.isString()) {
            String s = val.asString("");
            return ("null".equalsIgnoreCase(s) || "undefined".equalsIgnoreCase(s)) ? "" : s;
        }
        if (val.isValueNode()) {
            return val.asString("");
        }
        return val.toString();
    }

    private long generatePayOsOrderCode() {
        long millisPart = Instant.now().toEpochMilli() % 1_000_000_000_000L;
        int rand = ThreadLocalRandom.current().nextInt(10, 99);
        return millisPart * 100L + rand;
    }

    private String sanitizeDescription(String orderCode) {
        String clean = orderCode == null ? "LAGIISM ORDER" : orderCode.replaceAll("[^A-Za-z0-9 -]", "");
        return clean.length() > 25 ? clean.substring(0, 25) : clean;
    }

    private String hmacSha256Hex(String data, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.trim().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] bytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256 signature", e);
        }
    }
}
