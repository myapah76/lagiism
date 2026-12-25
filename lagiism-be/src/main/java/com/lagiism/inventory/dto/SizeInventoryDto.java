package com.lagiism.inventory.dto;

public record SizeInventoryDto(
        String size,
        int stockQuantity,
        int activeOrderedQuantity,
        int deliveredQuantity
) {}
