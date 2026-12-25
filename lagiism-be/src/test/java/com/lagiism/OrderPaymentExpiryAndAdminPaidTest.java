package com.lagiism;

import com.lagiism.account.repository.UserRepository;
import com.lagiism.account.service.AuditLogService;
import com.lagiism.catalog.repository.ProductRepository;
import com.lagiism.cms.repository.SiteSettingRepository;
import com.lagiism.email.service.EmailService;
import com.lagiism.inventory.service.InventoryService;
import com.lagiism.location.service.AddressAutocompleteService;
import com.lagiism.payment.config.PayOsProperties;
import com.lagiism.payment.dto.PayOsPaymentLinkResult;
import com.lagiism.payment.service.PayOsService;
import com.lagiism.shared.BadRequestException;
import com.lagiism.user.dto.MarkOrderPaidRequest;
import com.lagiism.user.dto.OrderDto;
import com.lagiism.user.entity.Order;
import com.lagiism.user.mapper.UserModuleMapper;
import com.lagiism.user.repository.OrderRepository;
import com.lagiism.user.service.impl.UserProfileServiceImpl;
import com.lagiism.voucher.service.VoucherService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderPaymentExpiryAndAdminPaidTest {

    @Mock private UserRepository userRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private ProductRepository productRepository;
    @Mock private SiteSettingRepository siteSettingRepository;
    @Mock private AuditLogService auditLogService;
    @Mock private PayOsService payOsService;
    @Mock private EmailService emailService;
    @Mock private InventoryService inventoryService;
    @Mock private AddressAutocompleteService addressAutocompleteService;
    @Mock private VoucherService voucherService;

    private UserProfileServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new UserProfileServiceImpl(
                userRepository,
                orderRepository,
                productRepository,
                siteSettingRepository,
                new UserModuleMapper(),
                auditLogService,
                payOsService,
                emailService,
                inventoryService,
                addressAutocompleteService,
                voucherService
        );
    }

    @Test
    void payOsPropertiesDefaultsTo20MinuteQrExpiry() {
        PayOsProperties props = new PayOsProperties();
        assertThat(props.getQrExpirySeconds()).isEqualTo(1200L);
    }

    @Test
    void lateWebhookAfterQrExpiryDoesNotConfirmOrderAndLogsRejection() {
        Order order = Order.builder()
                .id(1L)
                .orderCode("LG-20261212-0001")
                .status("PENDING")
                .paymentMethod("BANK")
                .paymentStatus("PENDING")
                .payosOrderCode(123456789L)
                .payosExpiredAt(Instant.now().minusSeconds(300))
                .totalVnd(500_000L)
                .recipientName("Test")
                .recipientPhone("0901234567")
                .shippingAddress("86 Thong Nhat")
                .items(new ArrayList<>())
                .build();

        when(orderRepository.findByPayosOrderCode(123456789L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        service.markOrderPaidByPayosCode(123456789L);

        assertThat(order.getPaymentStatus()).isEqualTo("EXPIRED");
        assertThat(order.getStatus()).isEqualTo("PENDING");
        assertThat(order.getPaidAt()).isNull();
        verify(auditLogService).record(
                eq("payos-webhook"),
                eq("ORDER_LATE_PAYMENT_REJECTED"),
                eq("ORDER"),
                eq("LG-20261212-0001"),
                contains("123456789")
        );
        verify(emailService, never()).sendOrderCreatedEmail(any(), any());
        verify(emailService, never()).sendAdminOrderPaidNotification(any(), any());
    }

    @Test
    void expireOverduePaymentQrsCancelsPayOsLinkAndMarksExpired() {
        Order overdueOrder = Order.builder()
                .id(2L)
                .orderCode("LG-20261212-0002")
                .status("PENDING")
                .paymentMethod("BANK")
                .paymentStatus("PENDING")
                .payosOrderCode(987654321L)
                .payosExpiredAt(Instant.now().minusSeconds(60))
                .totalVnd(700_000L)
                .recipientName("Test")
                .recipientPhone("0901234567")
                .shippingAddress("86 Thong Nhat")
                .items(new ArrayList<>())
                .build();

        when(orderRepository.findAllByPaymentStatusAndPayosExpiredAtBefore(eq("PENDING"), any(Instant.class)))
                .thenReturn(List.of(overdueOrder));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        int count = service.expireOverduePaymentQrs();

        assertThat(count).isEqualTo(1);
        assertThat(overdueOrder.getPaymentStatus()).isEqualTo("EXPIRED");
        verify(payOsService).cancelPaymentLink(eq(987654321L), contains("20 minutes"));
        verify(auditLogService).record(eq("system-scheduler"), eq("ORDER_QR_EXPIRED"), eq("ORDER"), eq("LG-20261212-0002"), anyString());
    }

    @Test
    void recreatePaymentQrCancelsOldPayOsLinkFirst() {
        Order order = Order.builder()
                .id(3L)
                .orderCode("LG-20261212-0003")
                .status("PENDING")
                .paymentMethod("BANK")
                .paymentStatus("EXPIRED")
                .payosOrderCode(111222333L)
                .totalVnd(500_000L)
                .recipientName("Test")
                .recipientPhone("0901234567")
                .shippingAddress("86 Thong Nhat")
                .items(new ArrayList<>())
                .build();

        Instant newExpiry = Instant.now().plusSeconds(1200);
        when(orderRepository.findByOrderCode("LG-20261212-0003")).thenReturn(Optional.of(order));
        when(payOsService.createPaymentLink(order)).thenReturn(Optional.of(new PayOsPaymentLinkResult(
                444555666L, "https://pay.os/new", "qr-data", "PENDING", "LAGIISM", "08070652005", "970422", newExpiry
        )));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderDto result = service.recreatePaymentQr("LG-20261212-0003");

        verify(payOsService).cancelPaymentLink(eq(111222333L), anyString());
        assertThat(result.payosOrderCode()).isEqualTo(444555666L);
        assertThat(result.paymentStatus()).isEqualTo("PENDING");
    }

    @Test
    void markOrderPaidByAdminRequiresProofUrlAndCancelsOldQr() {
        Order order = Order.builder()
                .id(4L)
                .orderCode("LG-20261212-0004")
                .status("PENDING")
                .paymentMethod("BANK")
                .paymentStatus("EXPIRED")
                .payosOrderCode(555666777L)
                .totalVnd(900_000L)
                .recipientName("Test")
                .recipientPhone("0901234567")
                .shippingAddress("86 Thong Nhat")
                .items(new ArrayList<>())
                .build();

        when(orderRepository.findById(4L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> service.markOrderPaidByAdmin(
                4L, new MarkOrderPaidRequest("   ", null, List.of()), "admin@lagiism.com"))
                .isInstanceOf(BadRequestException.class);

        OrderDto paid = service.markOrderPaidByAdmin(
                4L,
                new MarkOrderPaidRequest(
                        "https://res.cloudinary.com/demo/image/upload/proof1.jpg",
                        "lagiism/payment-proofs/p1",
                        List.of(
                                "https://res.cloudinary.com/demo/image/upload/proof1.jpg",
                                "https://res.cloudinary.com/demo/image/upload/proof2.jpg"
                        )
                ),
                "admin@lagiism.com"
        );

        assertThat(paid.paymentStatus()).isEqualTo("PAID");
        assertThat(paid.status()).isEqualTo("CONFIRMED");
        assertThat(paid.paymentProofImageUrl()).isEqualTo("https://res.cloudinary.com/demo/image/upload/proof1.jpg");
        assertThat(paid.paymentProofImageUrls()).containsExactly(
                "https://res.cloudinary.com/demo/image/upload/proof1.jpg",
                "https://res.cloudinary.com/demo/image/upload/proof2.jpg"
        );
        assertThat(paid.paymentProofPublicId()).isEqualTo("lagiism/payment-proofs/p1");
        verify(payOsService).cancelPaymentLink(eq(555666777L), contains("manually by admin"));
        verify(auditLogService).record(
                eq("admin@lagiism.com"),
                eq("ORDER_MARKED_PAID_BY_ADMIN"),
                eq("ORDER"),
                eq("LG-20261212-0004"),
                contains("proof1.jpg")
        );
        verify(emailService).sendOrderCreatedEmail(eq(order), anyString());
        verify(emailService).sendAdminOrderPaidNotification(eq(order), anyString());
    }

    @Test
    void deleteOrderByAdminCancelsPendingQrDeletesOrderAndLogsAudit() {
        Order order = Order.builder()
                .id(5L)
                .orderCode("LG-20261213-0005")
                .status("CANCELLED")
                .paymentMethod("BANK")
                .paymentStatus("EXPIRED")
                .payosOrderCode(777888999L)
                .totalVnd(600_000L)
                .recipientName("Test Delete")
                .recipientPhone("0901234567")
                .shippingAddress("86 Thong Nhat")
                .items(new ArrayList<>())
                .build();

        when(orderRepository.findById(5L)).thenReturn(Optional.of(order));

        service.deleteOrderByAdmin(5L, "admin@lagiism.com");

        verify(payOsService).cancelPaymentLink(eq(777888999L), contains("deleted by admin"));
        verify(orderRepository).delete(order);
        verify(auditLogService).record(
                eq("admin@lagiism.com"),
                eq("ORDER_DELETED_BY_ADMIN"),
                eq("ORDER"),
                eq("LG-20261213-0005"),
                contains("600000")
        );
    }
}
