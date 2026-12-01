package com.lagiism.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateOrderCustomerInfoRequest(
        @NotBlank(message = "Recipient name is required")
        @Size(max = 120)
        String recipientName,

        @NotBlank(message = "Phone number is required")
        @Size(max = 40)
        String recipientPhone,

        @Email(message = "Invalid email format")
        @Size(max = 160)
        String recipientEmail,

        @NotBlank(message = "Shipping address is required")
        @Size(max = 500)
        String shippingAddress,

        @Size(max = 120)
        String shippingCity,

        boolean updateUserProfile
) {
}
