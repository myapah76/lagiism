package com.lagiism.catalog.mapper;

import com.lagiism.catalog.dto.CategoryDto;
import com.lagiism.catalog.dto.DropCollectionDto;
import com.lagiism.catalog.dto.DropLookbookItemDto;
import com.lagiism.catalog.dto.ProductCardResponse;
import com.lagiism.catalog.dto.ProductDetailResponse;
import com.lagiism.catalog.dto.ProductDto;
import com.lagiism.catalog.dto.SaveCategoryRequest;
import com.lagiism.catalog.dto.SaveDropCollectionRequest;
import com.lagiism.catalog.dto.SaveProductRequest;
import com.lagiism.catalog.entity.Category;
import com.lagiism.catalog.entity.DropCollection;
import com.lagiism.catalog.entity.Product;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

@Component
@RequiredArgsConstructor
public class CatalogMapper {

    private final ObjectMapper objectMapper;

    public ProductCardResponse toProductCardResponse(Product p) {
        return new ProductCardResponse(
                p.getId(),
                p.getSlug(),
                p.getSku(),
                p.getName(),
                p.getNameVi(),
                p.getPriceVnd(),
                p.getCategoryCode(),
                p.getSetSlot(),
                p.getColorName(),
                p.getColorHex(),
                parseSizes(p.getSizesCsv()),
                p.getImageUrl(),
                p.getSecondaryImageUrl(),
                p.getBadgeText(),
                p.isOutOfStock(),
                p.isPreOrder(),
                p.getPreOrderDays(),
                p.getSortOrder(),
                p.getDropCode()
        );
    }

    public ProductDetailResponse toProductDetailResponse(Product p) {
        return new ProductDetailResponse(
                p.getId(),
                p.getSlug(),
                p.getSku(),
                p.getName(),
                p.getNameVi(),
                p.getPriceVnd(),
                p.getCategoryCode(),
                p.getSetSlot(),
                p.getColorName(),
                p.getColorHex(),
                parseSizes(p.getSizesCsv()),
                p.getImageUrl(),
                p.getSecondaryImageUrl(),
                parseGalleryImages(p.getGalleryImagesJson()),
                p.getGlbModelSlot(),
                p.getDescription(),
                p.getGsm(),
                p.getFabric(),
                p.getFit(),
                p.getOrigin(),
                p.getCoordinates(),
                p.getBadgeText(),
                p.isActive(),
                p.isOutOfStock(),
                p.isPreOrder(),
                p.getPreOrderDays(),
                p.getSortOrder(),
                p.getDropCode()
        );
    }

    public ProductDto toProductDto(Product p) {
        return new ProductDto(
                p.getId(),
                p.getSlug(),
                p.getSku(),
                p.getName(),
                p.getNameVi(),
                p.getPriceVnd(),
                p.getCategoryCode(),
                p.getSetSlot(),
                p.getColorName(),
                p.getColorHex(),
                parseSizes(p.getSizesCsv()),
                p.getImageUrl(),
                p.getImagePublicId(),
                p.getSecondaryImageUrl(),
                p.getSecondaryImagePublicId(),
                parseGalleryImages(p.getGalleryImagesJson()),
                p.getGlbModelSlot(),
                p.getDescription(),
                p.getGsm(),
                p.getFabric(),
                p.getFit(),
                p.getOrigin(),
                p.getCoordinates(),
                p.getBadgeText(),
                p.isActive(),
                p.isOutOfStock(),
                p.isPreOrder(),
                p.getPreOrderDays(),
                p.getSortOrder(),
                p.getDropCode()
        );
    }

    private List<String> parseSizes(String sizesCsv) {
        return Arrays.stream((sizesCsv != null ? sizesCsv : "1,2,3,4").split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
    }

    public void applyProductRequest(Product product, SaveProductRequest req) {
        product.setSlug(req.slug().trim().toLowerCase());
        product.setSku(req.sku().trim().toUpperCase());
        product.setName(req.name().trim());
        product.setNameVi(req.nameVi());
        product.setPriceVnd(req.priceVnd());
        product.setCategoryCode(req.categoryCode().trim().toUpperCase());
        product.setSetSlot(req.setSlot().trim().toUpperCase());
        product.setColorName(req.colorName().trim());
        product.setColorHex(req.colorHex().trim());
        product.setSizesCsv((req.sizes() != null && !req.sizes().isEmpty())
                ? String.join(",", req.sizes())
                : "1,2,3,4");
        product.setImageUrl(req.imageUrl().trim());
        product.setImagePublicId(req.imagePublicId());
        product.setSecondaryImageUrl(req.secondaryImageUrl());
        product.setSecondaryImagePublicId(req.secondaryImagePublicId());
        product.setGalleryImagesJson(serializeGalleryImages(req.galleryImages()));
        product.setGlbModelSlot(req.glbModelSlot());
        product.setDescription(req.description());
        product.setGsm(req.gsm());
        product.setFabric(req.fabric());
        product.setFit(req.fit());
        product.setOrigin(req.origin());
        product.setCoordinates(req.coordinates());
        product.setBadgeText(req.badgeText());
        product.setActive(req.active());
        product.setOutOfStock(Boolean.TRUE.equals(req.outOfStock()));
        boolean isPreOrder = Boolean.TRUE.equals(req.preOrder());
        product.setPreOrder(isPreOrder);
        product.setPreOrderDays(isPreOrder && req.preOrderDays() != null && req.preOrderDays() > 0
                ? req.preOrderDays()
                : null);
        product.setSortOrder(req.sortOrder());
        product.setDropCode(req.dropCode() != null && !req.dropCode().isBlank()
                ? req.dropCode().trim().toLowerCase()
                : null);
    }

    private List<String> parseGalleryImages(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            List<String> list = objectMapper.readValue(json, new TypeReference<List<String>>() {});
            if (list == null) {
                return Collections.emptyList();
            }
            return list.stream()
                    .filter(s -> s != null && !s.isBlank())
                    .map(String::trim)
                    .distinct()
                    .toList();
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private String serializeGalleryImages(List<String> galleryImages) {
        if (galleryImages == null || galleryImages.isEmpty()) {
            return null;
        }
        List<String> cleaned = galleryImages.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .distinct()
                .toList();
        if (cleaned.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(cleaned);
        } catch (Exception e) {
            return null;
        }
    }

    public CategoryDto toCategoryDto(Category category) {
        return new CategoryDto(
                category.getId(),
                category.getCode(),
                category.getTitle(),
                category.getSubtitle(),
                category.getImageUrl(),
                category.getImagePublicId(),
                category.getSortOrder(),
                category.isActive()
        );
    }

    public void applyCategoryRequest(Category category, SaveCategoryRequest req) {
        category.setCode(req.code().trim().toUpperCase());
        category.setTitle(req.title().trim());
        category.setSubtitle(req.subtitle());
        category.setImageUrl(req.imageUrl());
        category.setImagePublicId(req.imagePublicId());
        category.setSortOrder(req.sortOrder());
        category.setActive(req.active());
    }

    public DropCollectionDto toDropDto(DropCollection drop) {
        return new DropCollectionDto(
                drop.getId(),
                drop.getCode(),
                drop.getName(),
                drop.getSubtitle(),
                drop.getDescription(),
                drop.isNewArrival(),
                drop.isActive(),
                drop.getSortOrder(),
                parseLookbookImages(drop.getLookbookImagesJson())
        );
    }

    public void applyDropRequest(DropCollection drop, SaveDropCollectionRequest req) {
        drop.setCode(req.code().trim().toLowerCase());
        drop.setName(req.name().trim());
        drop.setSubtitle(req.subtitle() != null && !req.subtitle().isBlank() ? req.subtitle().trim() : null);
        drop.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        drop.setNewArrival(req.newArrival());
        drop.setActive(req.active());
        drop.setSortOrder(req.sortOrder());
        drop.setLookbookImagesJson(serializeLookbookImages(req.lookbookImages()));
    }

    private String normalizeLookbookLayout(String layout) {
        if (layout == null || layout.isBlank()) {
            return null;
        }
        String normalized = layout.trim().toUpperCase();
        return ("FULL".equals(normalized) || "HALF".equals(normalized)) ? normalized : null;
    }

    private List<DropLookbookItemDto> parseLookbookImages(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            List<DropLookbookItemDto> list = objectMapper.readValue(
                    json, new TypeReference<List<DropLookbookItemDto>>() {});
            if (list == null) {
                return Collections.emptyList();
            }
            return list.stream()
                    .filter(item -> item != null && item.imageUrl() != null && !item.imageUrl().isBlank())
                    .map(item -> new DropLookbookItemDto(
                            item.imageUrl().trim(),
                            item.productSlugs() == null
                                    ? Collections.emptyList()
                                    : item.productSlugs().stream()
                                            .filter(s -> s != null && !s.isBlank())
                                            .map(s -> s.trim().toLowerCase())
                                            .distinct()
                                            .toList(),
                            normalizeLookbookLayout(item.layout())
                    ))
                    .toList();
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private String serializeLookbookImages(List<DropLookbookItemDto> items) {
        if (items == null || items.isEmpty()) {
            return null;
        }
        List<DropLookbookItemDto> cleaned = items.stream()
                .filter(item -> item != null && item.imageUrl() != null && !item.imageUrl().isBlank())
                .map(item -> new DropLookbookItemDto(
                        item.imageUrl().trim(),
                        item.productSlugs() == null
                                ? Collections.emptyList()
                                : item.productSlugs().stream()
                                        .filter(s -> s != null && !s.isBlank())
                                        .map(s -> s.trim().toLowerCase())
                                        .distinct()
                                        .toList(),
                        normalizeLookbookLayout(item.layout())
                ))
                .toList();
        if (cleaned.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(cleaned);
        } catch (Exception e) {
            return null;
        }
    }
}
