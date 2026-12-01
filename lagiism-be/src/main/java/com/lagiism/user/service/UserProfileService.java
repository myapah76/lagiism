package com.lagiism.user.service;

import com.lagiism.account.entity.User;
import com.lagiism.account.repository.UserRepository;
import com.lagiism.account.service.AuditLogService;
import com.lagiism.email.service.EmailService;
import com.lagiism.payment.service.PayOsService;
import com.lagiism.shared.BadRequestException;
import com.lagiism.shared.ResourceNotFoundException;
import com.lagiism.user.dto.*;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import com.lagiism.user.mapper.UserModuleMapper;
import com.lagiism.user.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserProfileService {

    private static final DateTimeFormatter ORDER_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final Set<String> VALID_STATUSES = Set.of(
            "PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"
    );

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final UserModuleMapper mapper;
    private final AuditLogService auditLogService;
    private final PayOsService payOsService;
    private final EmailService emailService;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Transactional(readOnly = true)
    public UserProfileDto getProfile(String email) {
        User user = getUserByEmail(email);
        return mapper.toProfileDto(user);
    }

    @Transactional
    public UserProfileDto updateProfile(String email, UpdateProfileRequest request) {
        User user = getUserByEmail(email);
        mapper.applyProfileUpdate(user, request);
        User saved = userRepository.save(user);
        return mapper.toProfileDto(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getOrderHistory(String email) {
        User user = getUserByEmail(email);
        return orderRepository.findAllByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(mapper::toOrderDto)
                .toList();
    }

    @Transactional
    public OrderDto placeOrder(String email, CreateOrderRequest request) {
        User user = getUserByEmail(email);
        String paymentMethod = normalizePayment(request.paymentMethod());
        Order saved = createOrderInternal(
                user,
                "WEBSITE",
                paymentMethod,
                initialStatusForPayment(paymentMethod),
                request.recipientName(),
                request.recipientPhone(),
                request.recipientEmail() != null && !request.recipientEmail().isBlank()
                        ? request.recipientEmail()
                        : user.getEmail(),
                request.shippingAddress(),
                request.shippingCity(),
                request.note(),
                request.items()
        );
        syncUserDefaultsIfEmpty(user, saved);
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public OrderDto placeGuestOrder(CreateOrderRequest request) {
        String paymentMethod = normalizePayment(request.paymentMethod());
        Order saved = createOrderInternal(
                null,
                "WEBSITE",
                paymentMethod,
                initialStatusForPayment(paymentMethod),
                request.recipientName(),
                request.recipientPhone(),
                request.recipientEmail(),
                request.shippingAddress(),
                request.shippingCity(),
                request.note(),
                request.items()
        );
        return mapper.toOrderDto(saved);
    }

    @Transactional(readOnly = true)
    public OrderDto getPublicOrderByCodeAndToken(String orderCode, String token) {
        if (token == null || token.isBlank()) {
            throw new ResourceNotFoundException("Order not found");
        }
        Order order = orderRepository.findByOrderCode(orderCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
        String expected = order.getPublicAccessToken();
        if (expected == null || expected.isBlank() || !MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                token.trim().getBytes(StandardCharsets.UTF_8))) {
            throw new ResourceNotFoundException("Order not found");
        }
        return mapper.toOrderDto(order);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> listAllOrdersAdmin() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(mapper::toOrderDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrderDto> listOrdersByUserIdAdmin(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new ResourceNotFoundException("User not found: " + userId);
        }
        return orderRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(mapper::toOrderDto)
                .toList();
    }

    @Transactional
    public OrderDto createOrderByAdmin(AdminCreateOrderRequest request, String actorEmail) {
        User targetUser = null;
        if (request.userId() != null) {
            targetUser = userRepository.findById(request.userId())
                    .orElseThrow(() -> new ResourceNotFoundException("User not found: " + request.userId()));
        }
        String source = (request.orderSource() != null && !request.orderSource().isBlank())
                ? request.orderSource().trim().toUpperCase()
                : "INSTAGRAM";
        String paymentMethod = normalizePayment(request.paymentMethod());
        String status = (request.status() != null && !request.status().isBlank())
                ? normalizeStatus(request.status())
                : initialStatusForPayment(paymentMethod);

        Order saved = createOrderInternal(
                targetUser,
                source,
                paymentMethod,
                status,
                request.recipientName(),
                request.recipientPhone(),
                request.recipientEmail() != null && !request.recipientEmail().isBlank()
                        ? request.recipientEmail()
                        : (targetUser != null ? targetUser.getEmail() : null),
                request.shippingAddress(),
                request.shippingCity(),
                request.note(),
                request.items()
        );

        if (targetUser != null) {
            syncUserDefaultsIfEmpty(targetUser, saved);
        }

        auditLogService.record(actorEmail, "ADMIN_ORDER_CREATED", "ORDER", saved.getOrderCode(),
                "Created " + source + " order for " + saved.getRecipientName());
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, UpdateOrderStatusRequest request, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        String previousStatus = order.getStatus();
        String nextStatus = normalizeStatus(request.status());
        order.setStatus(nextStatus);
        if ("DELIVERED".equals(nextStatus) && "COD".equalsIgnoreCase(order.getPaymentMethod())
                && !"PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            order.setPaymentStatus("PAID");
            order.setPaidAt(Instant.now());
        }
        Order saved = orderRepository.save(order);
        auditLogService.record(actorEmail, "ORDER_STATUS_UPDATED", "ORDER", saved.getOrderCode(),
                "Status updated to " + saved.getStatus());
        if ("DELIVERED".equals(nextStatus) && !"DELIVERED".equalsIgnoreCase(previousStatus)) {
            emailService.sendOrderCompletedEmail(saved);
        }
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public void markOrderPaidByPayosCode(long payosOrderCode) {
        orderRepository.findByPayosOrderCode(payosOrderCode).ifPresent(order -> {
            if (!"PAID".equalsIgnoreCase(order.getPaymentStatus())) {
                order.setPaymentStatus("PAID");
                order.setPaidAt(Instant.now());
                if ("PENDING".equalsIgnoreCase(order.getStatus())) {
                    order.setStatus("CONFIRMED");
                }
                orderRepository.save(order);
                auditLogService.record("payos-webhook", "ORDER_PAID", "ORDER", order.getOrderCode(),
                        "PayOS payment confirmed for orderCode=" + payosOrderCode);
            }
        });
    }

    @Transactional
    public OrderDto syncPaymentByOrderCode(String orderCode) {
        Order order = orderRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderCode));
        return mapper.toOrderDto(syncOrderPaymentInternal(order, true));
    }

    @Transactional
    public OrderDto syncOrGeneratePayosAdmin(Long orderId, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        Order synced = syncOrderPaymentInternal(order, true);
        auditLogService.record(actorEmail, "ORDER_PAYMENT_SYNCED", "ORDER", synced.getOrderCode(),
                "Payment status: " + synced.getPaymentStatus());
        return mapper.toOrderDto(synced);
    }

    private Order syncOrderPaymentInternal(Order order, boolean generateIfMissing) {
        if ("PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            return order;
        }
        if (!isTransferPayment(order.getPaymentMethod())) {
            return order;
        }
        if (order.getPayosOrderCode() == null) {
            if (generateIfMissing && !"CANCELLED".equalsIgnoreCase(order.getStatus())) {
                payOsService.createPaymentLink(order).ifPresent(link -> {
                    order.setPayosOrderCode(link.payosOrderCode());
                    order.setPayosCheckoutUrl(link.checkoutUrl());
                    order.setPayosQrCode(link.qrCode());
                });
                return orderRepository.save(order);
            }
            return order;
        }
        payOsService.fetchPaymentStatus(order.getPayosOrderCode()).ifPresent(payosStatus -> {
            if ("PAID".equalsIgnoreCase(payosStatus)) {
                order.setPaymentStatus("PAID");
                order.setPaidAt(Instant.now());
                if ("PENDING".equalsIgnoreCase(order.getStatus())) {
                    order.setStatus("CONFIRMED");
                }
            } else if ("CANCELLED".equalsIgnoreCase(payosStatus) || "EXPIRED".equalsIgnoreCase(payosStatus)) {
                order.setPaymentStatus(payosStatus.toUpperCase());
            }
        });
        return orderRepository.save(order);
    }

    @Transactional
    public OrderDto updateOrderTracking(Long orderId, UpdateOrderTrackingRequest request, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        String code = request.shippingCode() != null && !request.shippingCode().isBlank()
                ? request.shippingCode().trim()
                : null;
        String url = request.trackingUrl() != null && !request.trackingUrl().isBlank()
                ? request.trackingUrl().trim()
                : null;
        if (url != null && !url.startsWith("http://") && !url.startsWith("https://")) {
            throw new BadRequestException("Tracking link must start with http:// or https://");
        }
        order.setShippingCode(code);
        order.setTrackingUrl(url);
        Order saved = orderRepository.save(order);
        auditLogService.record(actorEmail, "ORDER_TRACKING_UPDATED", "ORDER", saved.getOrderCode(),
                "Tracking code: " + (code != null ? code : "cleared"));
        return mapper.toOrderDto(saved);
    }

    private Order createOrderInternal(User user,
                                      String source,
                                      String paymentMethod,
                                      String status,
                                      String recipientName,
                                      String recipientPhone,
                                      String recipientEmail,
                                      String shippingAddress,
                                      String shippingCity,
                                      String note,
                                      List<CreateOrderItemRequest> reqItems) {
        long totalVnd = reqItems.stream()
                .mapToLong(item -> item.unitPriceVnd() * item.quantity())
                .sum();

        String orderCode = "LG-" + LocalDate.now().format(ORDER_DATE_FMT) + "-"
                + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String accessToken = UUID.randomUUID().toString().replace("-", "");
        String normalizedEmail = (recipientEmail != null && !recipientEmail.isBlank())
                ? recipientEmail.trim().toLowerCase()
                : null;

        Order order = Order.builder()
                .orderCode(orderCode)
                .user(user)
                .orderSource(source)
                .paymentMethod(paymentMethod)
                .paymentStatus("PENDING")
                .status(status)
                .totalVnd(totalVnd)
                .recipientName(recipientName.trim())
                .recipientPhone(recipientPhone.trim())
                .recipientEmail(normalizedEmail)
                .publicAccessToken(accessToken)
                .shippingAddress(shippingAddress.trim())
                .shippingCity(shippingCity != null && !shippingCity.isBlank() ? shippingCity.trim() : null)
                .note(note)
                .build();

        List<OrderItem> items = reqItems.stream()
                .map(reqItem -> mapper.toOrderItemEntity(order, reqItem))
                .toList();
        order.getItems().addAll(items);

        if (isTransferPayment(paymentMethod)) {
            payOsService.createPaymentLink(order).ifPresent(link -> {
                order.setPayosOrderCode(link.payosOrderCode());
                order.setPayosCheckoutUrl(link.checkoutUrl());
                order.setPayosQrCode(link.qrCode());
            });
        }

        Order saved = orderRepository.save(order);
        String baseUrl = frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173";
        String detailUrl = baseUrl + "/order/" + saved.getOrderCode() + "?token=" + saved.getPublicAccessToken();
        emailService.sendOrderCreatedEmail(saved, detailUrl);
        return saved;
    }

    private boolean isTransferPayment(String paymentMethod) {
        if (paymentMethod == null) {
            return false;
        }
        String upper = paymentMethod.trim().toUpperCase();
        return upper.equals("BANK") || upper.equals("PAYOS") || upper.equals("TRANSFER");
    }

    private void syncUserDefaultsIfEmpty(User user, Order saved) {
        boolean profileUpdated = false;
        if (user.getPhone() == null || user.getPhone().isBlank()) {
            user.setPhone(saved.getRecipientPhone());
            profileUpdated = true;
        }
        if (user.getDefaultAddress() == null || user.getDefaultAddress().isBlank()) {
            user.setDefaultAddress(saved.getShippingAddress());
            profileUpdated = true;
        }
        if ((user.getDefaultCity() == null || user.getDefaultCity().isBlank()) && saved.getShippingCity() != null) {
            user.setDefaultCity(saved.getShippingCity());
            profileUpdated = true;
        }
        if (profileUpdated) {
            userRepository.save(user);
        }
    }

    private String initialStatusForPayment(String paymentMethod) {
        return "COD".equalsIgnoreCase(paymentMethod) ? "CONFIRMED" : "PENDING";
    }

    private String normalizePayment(String paymentMethod) {
        if (paymentMethod == null || paymentMethod.isBlank()) {
            return "BANK";
        }
        String upper = paymentMethod.trim().toUpperCase();
        if (upper.equals("TRANSFER")) {
            return "BANK";
        }
        return (upper.equals("BANK") || upper.equals("PAYOS") || upper.equals("COD")) ? upper : "BANK";
    }

    private String normalizeStatus(String status) {
        String upper = status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(upper)) {
            throw new BadRequestException("Invalid order status: " + status);
        }
        return upper;
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
