package com.lagiism.catalog.service.impl;

import com.lagiism.catalog.service.*;

import com.lagiism.account.service.AuditLogService;
import com.lagiism.catalog.dto.*;
import com.lagiism.catalog.entity.Category;
import com.lagiism.catalog.entity.DropCollection;
import com.lagiism.catalog.entity.Product;
import com.lagiism.catalog.mapper.CatalogMapper;
import com.lagiism.catalog.repository.CategoryRepository;
import com.lagiism.catalog.repository.DropCollectionRepository;
import com.lagiism.catalog.repository.ProductRepository;
import com.lagiism.cloudinary.CloudinaryService;
import com.lagiism.shared.BadRequestException;
import com.lagiism.shared.CacheConfig;
import com.lagiism.shared.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CatalogServiceImpl implements CatalogService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final DropCollectionRepository dropCollectionRepository;
    private final CloudinaryService cloudinaryService;
    private final AuditLogService auditLogService;
    private final CatalogMapper catalogMapper;

    @Transactional(readOnly = true)
    @Cacheable(
            value = CacheConfig.PRODUCT_LIST_CACHE,
            key = "'cards:' + (#categoryCode == null ? 'all' : #categoryCode.trim().toLowerCase()) + ':' + (#dropCode == null ? 'all' : #dropCode.trim().toLowerCase())"
    )
    public List<ProductCardResponse> listPublicProducts(String categoryCode, String dropCode) {
        boolean hasCategory = categoryCode != null && !categoryCode.isBlank() && !categoryCode.equalsIgnoreCase("ALL");
        boolean hasDrop = dropCode != null && !dropCode.isBlank() && !dropCode.equalsIgnoreCase("ALL");
        List<Product> products;
        if (hasCategory && hasDrop) {
            products = productRepository.findAllByActiveTrueAndCategoryCodeIgnoreCaseAndDropCodeIgnoreCaseOrderBySortOrderAsc(
                    categoryCode.trim(), dropCode.trim());
        } else if (hasCategory) {
            products = productRepository.findAllByActiveTrueAndCategoryCodeIgnoreCaseOrderBySortOrderAsc(categoryCode.trim());
        } else if (hasDrop) {
            products = productRepository.findAllByActiveTrueAndDropCodeIgnoreCaseOrderBySortOrderAsc(dropCode.trim());
        } else {
            products = productRepository.findAllByActiveTrueOrderBySortOrderAsc();
        }
        return products.stream().map(catalogMapper::toProductCardResponse).toList();
    }

    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.PRODUCT_LIST_CACHE, key = "'new-arrivals'")
    public List<ProductCardResponse> listPublicNewArrivalProducts() {
        Set<String> newArrivalDropCodes = dropCollectionRepository
                .findAllByActiveTrueAndNewArrivalTrueOrderBySortOrderAscIdAsc()
                .stream()
                .map(DropCollection::getCode)
                .filter(code -> code != null && !code.isBlank())
                .map(String::toLowerCase)
                .collect(Collectors.toSet());

        List<Product> activeProducts = productRepository.findAllByActiveTrueOrderBySortOrderAsc();
        if (newArrivalDropCodes.isEmpty()) {
            return activeProducts.stream().map(catalogMapper::toProductCardResponse).toList();
        }
        return activeProducts.stream()
                .filter(p -> p.getDropCode() != null && newArrivalDropCodes.contains(p.getDropCode().toLowerCase()))
                .map(catalogMapper::toProductCardResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.PRODUCT_DETAIL_CACHE, key = "#slug == null ? '' : #slug.trim().toLowerCase()")
    public ProductDetailResponse getPublicProductBySlug(String slug) {
        return productRepository.findBySlugIgnoreCase(slug)
                .filter(Product::isActive)
                .map(catalogMapper::toProductDetailResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + slug));
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listPublicCategories() {
        return categoryRepository.findAllByActiveTrueOrderBySortOrderAsc().stream()
                .map(catalogMapper::toCategoryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProductDto> listAllProductsAdmin() {
        return productRepository.findAllByOrderBySortOrderAsc().stream()
                .map(catalogMapper::toProductDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> listAllCategoriesAdmin() {
        return categoryRepository.findAllByOrderBySortOrderAsc().stream()
                .map(catalogMapper::toCategoryDto)
                .toList();
    }

    @Transactional
    @CacheEvict(value = {CacheConfig.PRODUCT_DETAIL_CACHE, CacheConfig.PRODUCT_LIST_CACHE}, allEntries = true)
    public ProductDto saveProduct(Long id, SaveProductRequest req, String actorEmail) {
        Product product = (id != null)
                ? productRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + id))
                : new Product();

        catalogMapper.applyProductRequest(product, req);

        Product saved = productRepository.save(product);
        auditLogService.record(actorEmail, id == null ? "PRODUCT_CREATED" : "PRODUCT_UPDATED",
                "PRODUCT", String.valueOf(saved.getId()), "Saved product " + saved.getSku());
        return catalogMapper.toProductDto(saved);
    }

    @Transactional
    @CacheEvict(value = {CacheConfig.PRODUCT_DETAIL_CACHE, CacheConfig.PRODUCT_LIST_CACHE}, allEntries = true)
    public void deleteProduct(Long id, String actorEmail) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + id));
        String primaryPubId = product.getImagePublicId();
        String secondaryPubId = product.getSecondaryImagePublicId();
        productRepository.delete(product);
        cloudinaryService.deleteQuietly(primaryPubId);
        cloudinaryService.deleteQuietly(secondaryPubId);
        auditLogService.record(actorEmail, "PRODUCT_DELETED", "PRODUCT", String.valueOf(id),
                "Deleted product " + product.getSku());
    }

    @Transactional
    @CacheEvict(value = {CacheConfig.PRODUCT_LIST_CACHE, CacheConfig.PRODUCT_DETAIL_CACHE}, allEntries = true)
    public CategoryDto saveCategory(Long id, SaveCategoryRequest req, String actorEmail) {
        Category category = (id != null)
                ? categoryRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + id))
                : new Category();

        String previousCode = (id != null) ? category.getCode() : null;
        catalogMapper.applyCategoryRequest(category, req);

        Category saved = categoryRepository.save(category);
        if (previousCode != null && !previousCode.equalsIgnoreCase(saved.getCode())) {
            productRepository.updateCategoryCode(previousCode, saved.getCode());
        }
        auditLogService.record(actorEmail, id == null ? "CATEGORY_CREATED" : "CATEGORY_UPDATED",
                "CATEGORY", String.valueOf(saved.getId()), "Saved category " + saved.getCode());
        return catalogMapper.toCategoryDto(saved);
    }

    @Transactional
    public void deleteCategory(Long id, String actorEmail) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found: " + id));
        String pubId = category.getImagePublicId();
        categoryRepository.delete(category);
        cloudinaryService.deleteQuietly(pubId);
        auditLogService.record(actorEmail, "CATEGORY_DELETED", "CATEGORY", String.valueOf(id),
                "Deleted category " + category.getCode());
    }

    // ── Drops / Collections & New Arrivals ──────────────────────────────────

    @Transactional(readOnly = true)
    public List<DropCollectionDto> listPublicDrops() {
        return dropCollectionRepository.findAllByActiveTrueOrderBySortOrderAscIdAsc().stream()
                .map(catalogMapper::toDropDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DropCollectionDto> listPublicNewArrivalDrops() {
        return dropCollectionRepository.findAllByActiveTrueAndNewArrivalTrueOrderBySortOrderAscIdAsc().stream()
                .map(catalogMapper::toDropDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DropCollectionDto> listAllDropsAdmin() {
        return dropCollectionRepository.findAllByOrderBySortOrderAscIdAsc().stream()
                .map(catalogMapper::toDropDto)
                .toList();
    }

    @Transactional
    @CacheEvict(value = CacheConfig.PRODUCT_LIST_CACHE, allEntries = true)
    public DropCollectionDto saveDrop(Long id, SaveDropCollectionRequest req, String actorEmail) {
        String normalizedCode = req.code().trim().toLowerCase();
        dropCollectionRepository.findByCodeIgnoreCase(normalizedCode)
                .ifPresent(existing -> {
                    if (id == null || !existing.getId().equals(id)) {
                        throw new BadRequestException("Drop code already exists: " + normalizedCode);
                    }
                });

        DropCollection drop = (id != null)
                ? dropCollectionRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Drop not found: " + id))
                : new DropCollection();

        catalogMapper.applyDropRequest(drop, req);
        DropCollection saved = dropCollectionRepository.save(drop);
        auditLogService.record(actorEmail, id == null ? "DROP_CREATED" : "DROP_UPDATED",
                "DROP", String.valueOf(saved.getId()),
                "Saved drop " + saved.getCode() + " (newArrival=" + saved.isNewArrival() + ")");
        return catalogMapper.toDropDto(saved);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.PRODUCT_LIST_CACHE, allEntries = true)
    public DropCollectionDto setDropNewArrival(Long id, boolean newArrival, String actorEmail) {
        DropCollection drop = dropCollectionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Drop not found: " + id));
        drop.setNewArrival(newArrival);
        DropCollection saved = dropCollectionRepository.save(drop);
        auditLogService.record(actorEmail, "DROP_NEW_ARRIVAL_UPDATED",
                "DROP", String.valueOf(saved.getId()),
                "Set drop " + saved.getCode() + " newArrival=" + newArrival);
        return catalogMapper.toDropDto(saved);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.PRODUCT_LIST_CACHE, allEntries = true)
    public void deleteDrop(Long id, String actorEmail) {
        DropCollection drop = dropCollectionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Drop not found: " + id));
        dropCollectionRepository.delete(drop);
        auditLogService.record(actorEmail, "DROP_DELETED", "DROP", String.valueOf(id),
                "Deleted drop " + drop.getCode());
    }
}
