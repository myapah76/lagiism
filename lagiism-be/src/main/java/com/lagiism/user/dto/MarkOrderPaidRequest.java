package com.lagiism.user.dto;

import jakarta.validation.constraints.NotBlank;

public record MarkOrderPaidRequest(
        @NotBlank(message = "Payment proof image is required")
        String paymentProofImageUrl,
        String paymentProofPublicId
) {}
