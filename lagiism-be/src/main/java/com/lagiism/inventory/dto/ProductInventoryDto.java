package com.lagiism.inventory.dto;

import java.util.List;

public record ProductInventoryDto(
        Long productId,
        String slug,
        String sku,
        String name,
        String categoryCode,
        String colorName,
        String imageUrl,
        boolean active,
        boolean outOfStock,
        int totalStock,
        int totalActiveOrdered,
        int totalDelivered,
        List<SizeInventoryDto> sizes
) {}
