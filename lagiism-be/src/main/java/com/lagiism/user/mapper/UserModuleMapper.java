package com.lagiism.user.mapper;

import com.lagiism.account.entity.User;
import com.lagiism.user.dto.*;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

@Component
public class UserModuleMapper {

    public UserProfileDto toProfileDto(User user) {
        return new UserProfileDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPrimaryRole(),
                user.getRoleNames(),
                user.getAuthProvider(),
                user.getAvatarUrl(),
                user.getPhone(),
                user.getDefaultAddress(),
                user.getDefaultCity()
        );
    }

    public void applyProfileUpdate(User user, UpdateProfileRequest req) {
        user.setFullName(req.fullName().trim());
        user.setPhone(normalizeNullable(req.phone()));
        user.setDefaultAddress(normalizeNullable(req.defaultAddress()));
        user.setDefaultCity(normalizeNullable(req.defaultCity()));
    }

    public OrderDto toOrderDto(Order order) {
        List<OrderItemDto> itemDtos = order.getItems().stream()
                .map(this::toOrderItemDto)
                .toList();
        Long userId = order.getUser() != null ? order.getUser().getId() : null;
        String userEmail = order.getUser() != null ? order.getUser().getEmail() : null;
        return new OrderDto(
                order.getId(),
                order.getOrderCode(),
                userId,
                userEmail,
                order.getStatus(),
                order.getOrderSource(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getPayosOrderCode(),
                order.getPayosCheckoutUrl(),
                order.getPayosQrCode(),
                order.getPayosAccountName(),
                order.getPayosAccountNumber(),
                order.getPayosBankBin(),
                order.getPayosExpiredAt(),
                order.getPaidAt(),
                order.getPaymentProofImageUrl(),
                order.getPaymentProofPublicId(),
                parseProofUrls(order.getPaymentProofImageUrls(), order.getPaymentProofImageUrl()),
                order.getTotalVnd(),
                order.getVoucherCode(),
                order.getDiscountVnd(),
                order.isHasPreOrder(),
                order.getEstimatedDeliveryText(),
                order.getRecipientName(),
                order.getRecipientPhone(),
                order.getRecipientEmail(),
                order.getPublicAccessToken(),
                order.getShippingAddress(),
                order.getShippingCity(),
                order.getNote(),
                order.getShippingCode(),
                order.getTrackingUrl(),
                order.isResized(),
                order.getResizedAt(),
                order.getResizeNote(),
                itemDtos,
                order.getCreatedAt()
        );
    }

    public OrderItemDto toOrderItemDto(OrderItem item) {
        return new OrderItemDto(
                item.getId(),
                item.getProductSlug(),
                item.getProductName(),
                item.getSize(),
                item.getOriginalSize(),
                item.getColorName(),
                item.getUnitPriceVnd(),
                item.getQuantity(),
                item.getImageUrl()
        );
    }

    public OrderItem toOrderItemEntity(Order order, CreateOrderItemRequest req) {
        return OrderItem.builder()
                .order(order)
                .productSlug(req.productSlug().trim())
                .productName(req.productName().trim())
                .size(req.size().trim().toUpperCase())
                .colorName(req.colorName())
                .unitPriceVnd(req.unitPriceVnd())
                .quantity(req.quantity())
                .imageUrl(req.imageUrl())
                .build();
    }

    private List<String> parseProofUrls(String serialized, String singleFallback) {
        LinkedHashSet<String> urls = new LinkedHashSet<>();
        if (serialized != null && !serialized.isBlank()) {
            for (String line : serialized.split("\\R")) {
                String trimmed = line.trim();
                if (!trimmed.isEmpty()) {
                    urls.add(trimmed);
                }
            }
        }
        if (urls.isEmpty() && singleFallback != null && !singleFallback.isBlank()) {
            urls.add(singleFallback.trim());
        }
        return new ArrayList<>(urls);
    }

    private String normalizeNullable(String val) {
        if (val == null || val.isBlank()) {
            return null;
        }
        return val.trim();
    }
}
