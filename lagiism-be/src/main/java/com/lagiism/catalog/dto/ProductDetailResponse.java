package com.lagiism.catalog.dto;

import java.io.Serializable;
import java.util.List;

/**
 * Full Product Detail Page (PDP) response payload, cached in Redis by product slug.
 */
public record ProductDetailResponse(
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
        List<String> galleryImages,
        String glbModelSlot,
        String description,
        String gsm,
        String fabric,
        String fit,
        String origin,
        String coordinates,
        String badgeText,
        boolean active,
        boolean outOfStock,
        boolean preOrder,
        Integer preOrderDays,
        int sortOrder,
        String dropCode
) implements Serializable {}
