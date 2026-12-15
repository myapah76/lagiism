package com.lagiism.user.dto;

import java.util.List;

public record MarkOrderPaidRequest(
        String paymentProofImageUrl,
        String paymentProofPublicId,
        List<String> paymentProofImageUrls
) {}
