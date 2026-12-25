package com.lagiism.user.entity;

import com.lagiism.account.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_code", nullable = false, unique = true, length = 40)
    private String orderCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @JoinColumn(name = "user_id", nullable = true)
    private User user;

    @Column(nullable = false, length = 32)
    @Builder.Default
    private String status = "PENDING";

    @Column(name = "order_source", nullable = false, length = 32)
    @Builder.Default
    private String orderSource = "WEBSITE";

    @Column(name = "payment_method", nullable = false, length = 32)
    @Builder.Default
    private String paymentMethod = "BANK";

    @Column(name = "payment_status", nullable = false, length = 32)
    @Builder.Default
    private String paymentStatus = "PENDING";

    @Column(name = "payos_order_code", unique = true)
    private Long payosOrderCode;

    @Column(name = "payos_checkout_url", columnDefinition = "TEXT")
    private String payosCheckoutUrl;

    @Column(name = "payos_qr_code", columnDefinition = "TEXT")
    private String payosQrCode;

    @Column(name = "payos_account_name", length = 160)
    private String payosAccountName;

    @Column(name = "payos_account_number", length = 60)
    private String payosAccountNumber;

    @Column(name = "payos_bank_bin", length = 20)
    private String payosBankBin;

    @Column(name = "payos_expired_at")
    private Instant payosExpiredAt;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "payment_proof_image_url", columnDefinition = "TEXT")
    private String paymentProofImageUrl;

    @Column(name = "payment_proof_public_id", length = 255)
    private String paymentProofPublicId;

    @Column(name = "payment_proof_image_urls", columnDefinition = "TEXT")
    private String paymentProofImageUrls;

    @Column(name = "total_vnd", nullable = false)
    private long totalVnd;

    @Column(name = "voucher_code", length = 40)
    private String voucherCode;

    @Column(name = "discount_vnd", nullable = false)
    @Builder.Default
    private long discountVnd = 0L;

    @Column(name = "has_pre_order", nullable = false)
    @Builder.Default
    private boolean hasPreOrder = false;

    @Column(name = "estimated_delivery_text", length = 200)
    private String estimatedDeliveryText;

    @Column(name = "recipient_name", nullable = false, length = 120)
    private String recipientName;

    @Column(name = "recipient_phone", nullable = false, length = 30)
    private String recipientPhone;

    @Column(name = "recipient_email", length = 180)
    private String recipientEmail;

    @Column(name = "public_access_token", length = 64)
    private String publicAccessToken;

    @Column(name = "shipping_address", nullable = false, columnDefinition = "TEXT")
    private String shippingAddress;

    @Column(name = "shipping_city", length = 120)
    private String shippingCity;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "shipping_code", length = 120)
    private String shippingCode;

    @Column(name = "tracking_url", columnDefinition = "TEXT")
    private String trackingUrl;

    @Column(nullable = false)
    @Builder.Default
    private boolean resized = false;

    @Column(name = "resized_at")
    private Instant resizedAt;

    @Column(name = "resize_note", columnDefinition = "TEXT")
    private String resizeNote;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
