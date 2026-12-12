package com.lagiism.catalog.dto;

import java.io.Serializable;
import java.util.List;

/**
 * Lightweight projection for storefront product grids (Shop All, New Arrivals, Related).
 * Omits heavy detail fields (description, technical manifest, full gallery, 3D model, Cloudinary IDs).
 */
public record ProductCardResponse(
        Long id,
        String slug,
        String sku,
        String name,
        String nameVi,
        long priceVnd,
        String categoryCode,
        String setSlot,
        String colorName,
        String colorHex,
        List<String> sizes,
        String imageUrl,
        String secondaryImageUrl,
        String badgeText,
        boolean outOfStock,
        boolean preOrder,
        Integer preOrderDays,
        int sortOrder,
        String dropCode
) implements Serializable {}
