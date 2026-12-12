package com.lagiism.user.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;

import java.util.List;

public record CreateOrderRequest(
        @NotBlank(message = "Vui lòng nhập họ và tên người nhận")
        String recipientName,
        @NotBlank(message = "Vui lòng nhập số điện thoại")
        @Pattern(regexp = "^[0-9+\\-\\s().]{8,20}$", message = "Số điện thoại không hợp lệ (8–20 ký tự)")
        String recipientPhone,
        @Email(message = "Địa chỉ email không đúng định dạng")
        String recipientEmail,
        @NotBlank(message = "Vui lòng nhập địa chỉ giao hàng")
        String shippingAddress,
        String shippingCity,
        String countryId,
        String provinceCode,
        String districtCode,
        String wardCode,
        String shippingMethod,
        Long shippingFeeVnd,
        String paymentMethod,
        String voucherCode,
        String note,
        @NotEmpty(message = "Giỏ hàng không được để trống")
        List<@Valid CreateOrderItemRequest> items
) {}
