package com.lagiism.user.service.impl;

import com.lagiism.user.service.*;

import com.lagiism.account.entity.User;
import com.lagiism.account.repository.UserRepository;
import com.lagiism.account.service.AuditLogService;
import com.lagiism.catalog.entity.Product;
import com.lagiism.catalog.repository.ProductRepository;
import com.lagiism.cms.repository.SiteSettingRepository;
import com.lagiism.email.service.EmailService;
import com.lagiism.inventory.service.InventoryService;
import com.lagiism.location.service.AddressAutocompleteService;
import com.lagiism.payment.service.PayOsService;
import com.lagiism.shared.BadRequestException;
import com.lagiism.shared.ResourceNotFoundException;
import com.lagiism.user.dto.*;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import com.lagiism.user.mapper.UserModuleMapper;
import com.lagiism.user.repository.OrderRepository;
import com.lagiism.voucher.dto.VoucherCheckItemRequest;
import com.lagiism.voucher.service.VoucherService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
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
public class UserProfileServiceImpl implements UserProfileService {

    private static final DateTimeFormatter ORDER_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final Set<String> VALID_STATUSES = Set.of(
            "PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"
    );

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final SiteSettingRepository siteSettingRepository;
    private final UserModuleMapper mapper;
    private final AuditLogService auditLogService;
    private final PayOsService payOsService;
    private final EmailService emailService;
    private final InventoryService inventoryService;
    private final AddressAutocompleteService addressAutocompleteService;
    private final VoucherService voucherService;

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
                .filter(order -> !"CANCELLED".equalsIgnoreCase(order.getStatus()))
                .map(mapper::toOrderDto)
                .toList();
    }

    @Transactional
    public OrderDto placeOrder(String email, CreateOrderRequest request) {
        User user = getUserByEmail(email);
        validateStorefrontItemsAvailable(request.items());
        String paymentMethod = "BANK";
        long shippingFeeVnd = resolveShippingFeeVnd(
                request.countryId(), request.provinceCode(), request.shippingMethod(), request.shippingFeeVnd()
        );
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
                shippingFeeVnd,
                request.voucherCode(),
                request.items()
        );
        syncUserDefaultsIfEmpty(user, saved);
        addressAutocompleteService.recordOrderAddress(
                request.countryId(),
                request.shippingAddress(),
                request.shippingCity(),
                request.provinceCode(),
                request.districtCode(),
                request.wardCode()
        );
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public OrderDto placeGuestOrder(CreateOrderRequest request) {
        validateStorefrontItemsAvailable(request.items());
        String paymentMethod = "BANK";
        long shippingFeeVnd = resolveShippingFeeVnd(
                request.countryId(), request.provinceCode(), request.shippingMethod(), request.shippingFeeVnd()
        );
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
                shippingFeeVnd,
                request.voucherCode(),
                request.items()
        );
        addressAutocompleteService.recordOrderAddress(
                request.countryId(),
                request.shippingAddress(),
                request.shippingCity(),
                request.provinceCode(),
                request.districtCode(),
                request.wardCode()
        );
        return mapper.toOrderDto(saved);
    }

    private long resolveShippingFeeVnd(String countryId, String provinceCode, String shippingMethod, Long requestedFee) {
        boolean freeShipping = siteSettingRepository.findBySettingKey("free_shipping_enabled")
                .map(s -> "true".equalsIgnoreCase(s.getSettingValue()))
                .orElse(false);
        if (freeShipping) {
            return 0L;
        }
        String country = (countryId == null || countryId.isBlank()) ? "VN" : countryId.trim().toUpperCase();
        if (!"VN".equals(country)) {
            return 250_000L;
        }
        if (provinceCode != null && !provinceCode.isBlank()) {
            String pCode = provinceCode.trim();
            if ("79".equals(pCode)) {
                return "HCM_EXPRESS".equalsIgnoreCase(shippingMethod) ? 40_000L : 25_000L;
            }
            return 35_000L;
        }
        return (requestedFee != null && requestedFee > 0) ? requestedFee : 0L;
    }

    private void validateStorefrontItemsAvailable(List<CreateOrderItemRequest> items) {
        if (items == null) {
            return;
        }
        for (CreateOrderItemRequest item : items) {
            if (item.productSlug() == null || item.productSlug().isBlank()) {
                continue;
            }
            Product product = productRepository.findBySlugIgnoreCase(item.productSlug().trim()).orElse(null);
            if (product != null) {
                if (!product.isActive()) {
                    throw new BadRequestException("Product is no longer available: " + product.getName());
                }
                if (product.isOutOfStock()) {
                    throw new BadRequestException("Product is currently out of stock: " + product.getName());
                }
            }
        }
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
                0L,
                request.voucherCode(),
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
        boolean codTransitionedToPaid = false;
        if ("DELIVERED".equals(nextStatus) && "COD".equalsIgnoreCase(order.getPaymentMethod())
                && !"PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            order.setPaymentStatus("PAID");
            order.setPaidAt(Instant.now());
            codTransitionedToPaid = true;
        }
        if ("CANCELLED".equals(nextStatus) && !"PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            if (order.getPayosOrderCode() != null) {
                payOsService.cancelPaymentLink(order.getPayosOrderCode(), "Order cancelled by admin");
            }
            if (isTransferPayment(order.getPaymentMethod())) {
                order.setPaymentStatus("CANCELLED");
            }
        }
        Order saved = orderRepository.save(order);
        auditLogService.record(actorEmail, "ORDER_STATUS_UPDATED", "ORDER", saved.getOrderCode(),
                "Status updated to " + saved.getStatus());
        if ("CANCELLED".equals(nextStatus) && !"CANCELLED".equalsIgnoreCase(previousStatus)) {
            restoreInventoryForOrder(saved);
        }
        if ("CONFIRMED".equals(nextStatus) && !"CONFIRMED".equalsIgnoreCase(previousStatus)) {
            emailService.sendOrderCreatedEmail(saved, buildOrderDetailUrl(saved));
        } else if ("CANCELLED".equals(nextStatus) && !"CANCELLED".equalsIgnoreCase(previousStatus)) {
            emailService.sendOrderCancelledEmail(saved);
        }
        if (codTransitionedToPaid) {
            emailService.sendAdminOrderPaidNotification(saved, buildOrderDetailUrl(saved));
        }
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public void markOrderPaidByPayosCode(long payosOrderCode) {
        orderRepository.findByPayosOrderCode(payosOrderCode).ifPresent(order -> {
            if ("PAID".equalsIgnoreCase(order.getPaymentStatus())) {
                return;
            }
            boolean isCancelledOrder = "CANCELLED".equalsIgnoreCase(order.getStatus());
            boolean isInactivePayment = "EXPIRED".equalsIgnoreCase(order.getPaymentStatus())
                    || "CANCELLED".equalsIgnoreCase(order.getPaymentStatus());
            boolean isPastExpiry = order.getPayosExpiredAt() != null
                    && Instant.now().isAfter(order.getPayosExpiredAt().plusSeconds(30));

            if (isCancelledOrder || isInactivePayment || isPastExpiry) {
                if ("PENDING".equalsIgnoreCase(order.getPaymentStatus())) {
                    order.setPaymentStatus("EXPIRED");
                    orderRepository.save(order);
                }
                auditLogService.record(
                        "payos-webhook",
                        "ORDER_LATE_PAYMENT_REJECTED",
                        "ORDER",
                        order.getOrderCode(),
                        "Late PayOS payment received after QR expiry/cancellation for payosOrderCode="
                                + payosOrderCode + " (status=" + order.getStatus()
                                + ", paymentStatus=" + order.getPaymentStatus() + ")"
                );
                return;
            }

            order.setPaymentStatus("PAID");
            order.setPaidAt(Instant.now());
            if ("PENDING".equalsIgnoreCase(order.getStatus())) {
                order.setStatus("CONFIRMED");
            }
            Order saved = orderRepository.save(order);
            auditLogService.record("payos-webhook", "ORDER_PAID", "ORDER", saved.getOrderCode(),
                    "PayOS payment confirmed for orderCode=" + payosOrderCode);
            String detailUrl = buildOrderDetailUrl(saved);
            emailService.sendOrderCreatedEmail(saved, detailUrl);
            emailService.sendAdminOrderPaidNotification(saved, detailUrl);
        });
    }

    @Scheduled(fixedDelayString = "${app.payos.expiry-sweep-ms:60000}")
    @Transactional
    public int expireOverduePaymentQrs() {
        List<Order> overdue = orderRepository.findAllByPaymentStatusAndPayosExpiredAtBefore("PENDING", Instant.now());
        int expiredCount = 0;
        for (Order order : overdue) {
            if (order.getPayosOrderCode() != null) {
                payOsService.cancelPaymentLink(order.getPayosOrderCode(), "QR expired after 20 minutes");
            }
            order.setPaymentStatus("EXPIRED");
            orderRepository.save(order);
            auditLogService.record("system-scheduler", "ORDER_QR_EXPIRED", "ORDER", order.getOrderCode(),
                    "Payment QR expired after 20 minutes and PayOS link was cancelled");
            expiredCount++;
        }
        return expiredCount;
    }

    @Transactional
    public OrderDto syncPaymentByOrderCode(String orderCode) {
        Order order = orderRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderCode));
        return mapper.toOrderDto(syncOrderPaymentInternal(order, true));
    }

    @Transactional
    public OrderDto recreatePaymentQr(String orderCode) {
        Order order = orderRepository.findByOrderCode(orderCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderCode));
        if ("PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            return mapper.toOrderDto(order);
        }
        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Cannot recreate QR for a cancelled order");
        }
        if (!isTransferPayment(order.getPaymentMethod())) {
            throw new BadRequestException("Order does not use bank transfer payment");
        }
        if (order.getPayosOrderCode() != null) {
            payOsService.cancelPaymentLink(order.getPayosOrderCode(), "Replaced by new QR");
        }
        payOsService.createPaymentLink(order).ifPresentOrElse(link -> {
            order.setPayosOrderCode(link.payosOrderCode());
            order.setPayosCheckoutUrl(link.checkoutUrl());
            order.setPayosQrCode(link.qrCode());
            order.setPayosAccountName(link.accountName());
            order.setPayosAccountNumber(link.accountNumber());
            order.setPayosBankBin(link.bankBin());
            order.setPayosExpiredAt(link.expiredAt());
            order.setPaymentStatus("PENDING");
        }, () -> {
            throw new BadRequestException("Unable to recreate payment QR right now. Please try again.");
        });
        return mapper.toOrderDto(orderRepository.save(order));
    }

    @Transactional
    public OrderDto cancelUnpaidOrder(String orderCode, String token) {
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
        if ("PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            throw new BadRequestException("Cannot cancel an order that has already been paid");
        }
        if (order.getPayosOrderCode() != null) {
            payOsService.cancelPaymentLink(order.getPayosOrderCode(), "Order cancelled by customer");
        }
        boolean wasAlreadyCancelled = "CANCELLED".equalsIgnoreCase(order.getStatus());
        order.setStatus("CANCELLED");
        order.setPaymentStatus("CANCELLED");
        Order saved = orderRepository.save(order);
        if (!wasAlreadyCancelled) {
            restoreInventoryForOrder(saved);
        }
        auditLogService.record("customer", "ORDER_CANCELLED", "ORDER", saved.getOrderCode(),
                "Unpaid order cancelled by customer during checkout");
        return mapper.toOrderDto(saved);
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

    @Transactional
    public OrderDto markOrderPaidByAdmin(Long orderId, MarkOrderPaidRequest request, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Cannot mark a cancelled order as paid");
        }
        java.util.LinkedHashSet<String> validProofUrls = new java.util.LinkedHashSet<>();
        if (request.paymentProofImageUrls() != null) {
            for (String rawUrl : request.paymentProofImageUrls()) {
                if (rawUrl != null) {
                    String trimmed = rawUrl.trim();
                    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                        validProofUrls.add(trimmed);
                    }
                }
            }
        }
        if (request.paymentProofImageUrl() != null) {
            String trimmed = request.paymentProofImageUrl().trim();
            if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                validProofUrls.add(trimmed);
            }
        }
        if (validProofUrls.isEmpty()) {
            throw new BadRequestException("At least one valid payment proof image URL is required");
        }
        String firstProofUrl = validProofUrls.iterator().next();
        String serializedProofUrls = String.join("\n", validProofUrls);
        String proofPublicId = request.paymentProofPublicId() != null && !request.paymentProofPublicId().isBlank()
                ? request.paymentProofPublicId().trim()
                : null;

        boolean alreadyPaid = "PAID".equalsIgnoreCase(order.getPaymentStatus());
        order.setPaymentProofImageUrl(firstProofUrl);
        order.setPaymentProofPublicId(proofPublicId);
        order.setPaymentProofImageUrls(serializedProofUrls);

        if (!alreadyPaid) {
            if (order.getPayosOrderCode() != null) {
                payOsService.cancelPaymentLink(order.getPayosOrderCode(), "Marked as PAID manually by admin");
            }
            order.setPaymentStatus("PAID");
            order.setPaidAt(Instant.now());
            if ("PENDING".equalsIgnoreCase(order.getStatus())) {
                order.setStatus("CONFIRMED");
            }
        }

        Order saved = orderRepository.save(order);
        auditLogService.record(actorEmail, "ORDER_MARKED_PAID_BY_ADMIN", "ORDER", saved.getOrderCode(),
                "Manually marked PAID by admin with " + validProofUrls.size() + " proof image(s): " + firstProofUrl);
        if (!alreadyPaid) {
            String detailUrl = buildOrderDetailUrl(saved);
            emailService.sendOrderCreatedEmail(saved, detailUrl);
            emailService.sendAdminOrderPaidNotification(saved, detailUrl);
        }
        return mapper.toOrderDto(saved);
    }

    @Transactional
    public void deleteOrderByAdmin(Long orderId, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if (!"PAID".equalsIgnoreCase(order.getPaymentStatus()) && order.getPayosOrderCode() != null) {
            payOsService.cancelPaymentLink(order.getPayosOrderCode(), "Order permanently deleted by admin");
        }
        String code = order.getOrderCode();
        String summary = "Deleted order " + code + " (status=" + order.getStatus()
                + ", paymentStatus=" + order.getPaymentStatus()
                + ", recipient=" + order.getRecipientName()
                + ", totalVnd=" + order.getTotalVnd() + ")";
        if (!"CANCELLED".equalsIgnoreCase(order.getStatus())) {
            restoreInventoryForOrder(order);
        }
        orderRepository.delete(order);
        auditLogService.record(actorEmail, "ORDER_DELETED_BY_ADMIN", "ORDER", code, summary);
    }

    @Transactional
    public OrderDto resizeOrderByAdmin(Long orderId, ResizeOrderRequest request, String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if ("CANCELLED".equalsIgnoreCase(order.getStatus())) {
            throw new BadRequestException("Cannot resize a cancelled order");
        }

        java.util.Map<Long, OrderItem> itemById = new java.util.HashMap<>();
        for (OrderItem item : order.getItems()) {
            if (item.getId() != null) {
                itemById.put(item.getId(), item);
            }
        }

        List<String> changes = new java.util.ArrayList<>();
        for (ResizeOrderRequest.ItemResize reqItem : request.items()) {
            OrderItem item = itemById.get(reqItem.orderItemId());
            if (item == null) {
                throw new BadRequestException("Order item not found on order: " + reqItem.orderItemId());
            }
            String oldSize = item.getSize() != null ? item.getSize().trim().toUpperCase() : "";
            String newSize = reqItem.newSize().trim().toUpperCase();
            if (newSize.isEmpty()) {
                throw new BadRequestException("New size cannot be empty");
            }
            if (!oldSize.equals(newSize)) {
                if (item.getOriginalSize() == null || item.getOriginalSize().isBlank()) {
                    item.setOriginalSize(oldSize);
                }
                inventoryService.adjustStockBySlugAndSize(item.getProductSlug(), oldSize, item.getQuantity());
                inventoryService.adjustStockBySlugAndSize(item.getProductSlug(), newSize, -item.getQuantity());
                item.setSize(newSize);
                changes.add(item.getProductName() + ": " + oldSize + " -> " + newSize + " (x" + item.getQuantity() + ")");
            }
        }

        if (changes.isEmpty()) {
            throw new BadRequestException("No size changes detected");
        }

        order.setResized(true);
        order.setResizedAt(Instant.now());
        if (request.resizeNote() != null && !request.resizeNote().isBlank()) {
            order.setResizeNote(request.resizeNote().trim());
        }
        Order saved = orderRepository.save(order);
        auditLogService.record(actorEmail, "ORDER_RESIZED", "ORDER", saved.getOrderCode(),
                "Resized items: " + String.join("; ", changes));
        return mapper.toOrderDto(saved);
    }

    private void deductInventoryForOrder(Order order) {
        if (order == null || order.getItems() == null) return;
        for (OrderItem item : order.getItems()) {
            inventoryService.adjustStockBySlugAndSize(item.getProductSlug(), item.getSize(), -item.getQuantity());
        }
    }

    private void restoreInventoryForOrder(Order order) {
        if (order == null || order.getItems() == null) return;
        for (OrderItem item : order.getItems()) {
            inventoryService.adjustStockBySlugAndSize(item.getProductSlug(), item.getSize(), item.getQuantity());
        }
    }

    private Order syncOrderPaymentInternal(Order order, boolean generateIfMissing) {
        if ("PAID".equalsIgnoreCase(order.getPaymentStatus())) {
            return order;
        }
        if ("CANCELLED".equalsIgnoreCase(order.getStatus())
                || "CANCELLED".equalsIgnoreCase(order.getPaymentStatus())
                || "EXPIRED".equalsIgnoreCase(order.getPaymentStatus())) {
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
                    order.setPayosAccountName(link.accountName());
                    order.setPayosAccountNumber(link.accountNumber());
                    order.setPayosBankBin(link.bankBin());
                    order.setPayosExpiredAt(link.expiredAt());
                });
                return orderRepository.save(order);
            }
            return order;
        }
        if (order.getPayosExpiredAt() != null && Instant.now().isAfter(order.getPayosExpiredAt())) {
            payOsService.cancelPaymentLink(order.getPayosOrderCode(), "QR expired after 20 minutes");
            order.setPaymentStatus("EXPIRED");
            Order saved = orderRepository.save(order);
            auditLogService.record("system", "ORDER_QR_EXPIRED", "ORDER", saved.getOrderCode(),
                    "Payment QR expired during sync and PayOS link was cancelled");
            return saved;
        }
        boolean[] transitionedToPaid = {false};
        payOsService.fetchPaymentStatus(order.getPayosOrderCode()).ifPresent(payosStatus -> {
            if ("PAID".equalsIgnoreCase(payosStatus)) {
                order.setPaymentStatus("PAID");
                order.setPaidAt(Instant.now());
                if ("PENDING".equalsIgnoreCase(order.getStatus())) {
                    order.setStatus("CONFIRMED");
                }
                transitionedToPaid[0] = true;
            } else if ("CANCELLED".equalsIgnoreCase(payosStatus) || "EXPIRED".equalsIgnoreCase(payosStatus)) {
                order.setPaymentStatus(payosStatus.toUpperCase());
            }
        });
        Order saved = orderRepository.save(order);
        if (transitionedToPaid[0]) {
            String detailUrl = buildOrderDetailUrl(saved);
            emailService.sendOrderCreatedEmail(saved, detailUrl);
            emailService.sendAdminOrderPaidNotification(saved, detailUrl);
        }
        return saved;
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

    @Transactional
    public OrderDto updateOrderCustomerInfo(Long orderId,
                                            UpdateOrderCustomerInfoRequest request,
                                            String actorEmail) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));

        String recipientName = request.recipientName().trim();
        String recipientPhone = request.recipientPhone().trim();
        String normalizedEmail = (request.recipientEmail() != null && !request.recipientEmail().isBlank())
                ? request.recipientEmail().trim().toLowerCase()
                : null;
        String shippingAddress = request.shippingAddress().trim();
        String shippingCity = (request.shippingCity() != null && !request.shippingCity().isBlank())
                ? request.shippingCity().trim()
                : null;

        order.setRecipientName(recipientName);
        order.setRecipientPhone(recipientPhone);
        order.setRecipientEmail(normalizedEmail);
        order.setShippingAddress(shippingAddress);
        order.setShippingCity(shippingCity);

        boolean profileUpdated = false;
        if (request.updateUserProfile() && order.getUser() != null) {
            User linkedUser = order.getUser();
            if (normalizedEmail != null && !normalizedEmail.equalsIgnoreCase(linkedUser.getEmail())) {
                userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existing -> {
                    if (!existing.getId().equals(linkedUser.getId())) {
                        throw new BadRequestException("Email is already used by another account.");
                    }
                });
                linkedUser.setEmail(normalizedEmail);
            }
            linkedUser.setFullName(recipientName);
            linkedUser.setPhone(recipientPhone);
            linkedUser.setDefaultAddress(shippingAddress);
            linkedUser.setDefaultCity(shippingCity);
            userRepository.save(linkedUser);
            profileUpdated = true;
        }

        Order saved = orderRepository.save(order);
        auditLogService.record(
                actorEmail,
                "ORDER_CUSTOMER_INFO_UPDATED",
                "ORDER",
                saved.getOrderCode(),
                profileUpdated
                        ? "Updated order customer info and synced linked user profile"
                        : "Updated order customer info only (user profile unchanged)"
        );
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
                                      long shippingFeeVnd,
                                      String voucherCode,
                                      List<CreateOrderItemRequest> reqItems) {
        long itemsSubtotalVnd = reqItems.stream()
                .mapToLong(item -> item.unitPriceVnd() * item.quantity())
                .sum();

        List<VoucherCheckItemRequest> voucherItems = reqItems.stream()
                .map(i -> new VoucherCheckItemRequest(i.productSlug(), null, i.unitPriceVnd(), i.quantity()))
                .toList();
        VoucherService.AppliedVoucherResult appliedVoucher =
                voucherService.validateAndConsumeVoucher(voucherCode, voucherItems);

        long discountVnd = Math.min(appliedVoucher.discountVnd(), itemsSubtotalVnd);
        long totalVnd = Math.max(0L, itemsSubtotalVnd - discountVnd) + Math.max(0L, shippingFeeVnd);

        DeliveryEstimate deliveryEstimate = computeDeliveryEstimate(reqItems);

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
                .voucherCode(appliedVoucher.voucherCode())
                .discountVnd(discountVnd)
                .hasPreOrder(deliveryEstimate.hasPreOrder())
                .estimatedDeliveryText(deliveryEstimate.label())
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
                order.setPayosAccountName(link.accountName());
                order.setPayosAccountNumber(link.accountNumber());
                order.setPayosBankBin(link.bankBin());
                order.setPayosExpiredAt(link.expiredAt());
            });
        }

        Order saved = orderRepository.save(order);
        deductInventoryForOrder(saved);
        if (!isTransferPayment(paymentMethod)) {
            emailService.sendOrderCreatedEmail(saved, buildOrderDetailUrl(saved));
        }
        return saved;
    }

    private DeliveryEstimate computeDeliveryEstimate(List<CreateOrderItemRequest> reqItems) {
        int stdMin = parsePositiveIntSetting("delivery_standard_min_days", 2);
        int stdMax = Math.max(stdMin, parsePositiveIntSetting("delivery_standard_max_days", 4));
        int defaultPreOrderExtra = parsePositiveIntSetting("delivery_preorder_extra_days", 7);

        boolean hasPreOrder = false;
        int maxExtraDays = 0;
        if (reqItems != null) {
            for (CreateOrderItemRequest item : reqItems) {
                if (item.productSlug() == null || item.productSlug().isBlank()) continue;
                Product p = productRepository.findBySlugIgnoreCase(item.productSlug().trim()).orElse(null);
                if (p != null && p.isPreOrder()) {
                    hasPreOrder = true;
                    int extra = (p.getPreOrderDays() != null && p.getPreOrderDays() > 0)
                            ? p.getPreOrderDays()
                            : defaultPreOrderExtra;
                    maxExtraDays = Math.max(maxExtraDays, extra);
                }
            }
        }

        if (hasPreOrder) {
            int totalMin = stdMin + maxExtraDays;
            int totalMax = stdMax + maxExtraDays;
            String label = totalMin + "–" + totalMax + " ngày (bao gồm Pre-Order +" + maxExtraDays
                    + " ngày) / " + totalMin + "–" + totalMax + " days (includes Pre-Order +" + maxExtraDays + "d)";
            return new DeliveryEstimate(true, label);
        }
        String label = stdMin + "–" + stdMax + " ngày làm việc / " + stdMin + "–" + stdMax + " business days";
        return new DeliveryEstimate(false, label);
    }

    private int parsePositiveIntSetting(String key, int fallback) {
        return siteSettingRepository.findBySettingKey(key)
                .map(s -> {
                    try {
                        int val = Integer.parseInt(s.getSettingValue().trim());
                        return val > 0 ? val : fallback;
                    } catch (Exception e) {
                        return fallback;
                    }
                })
                .orElse(fallback);
    }

    private record DeliveryEstimate(boolean hasPreOrder, String label) {}

    private String buildOrderDetailUrl(Order order) {
        String baseUrl = frontendUrl != null ? frontendUrl.replaceAll("/+$", "") : "http://localhost:5173";
        return baseUrl + "/order/" + order.getOrderCode() + "?token=" + order.getPublicAccessToken();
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
