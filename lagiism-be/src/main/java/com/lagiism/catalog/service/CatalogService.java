package com.lagiism.catalog.service;

import com.lagiism.catalog.dto.*;

import java.util.List;

public interface CatalogService {
    List<ProductCardResponse> listPublicProducts(String categoryCode, String dropCode);
    List<ProductCardResponse> listPublicNewArrivalProducts();
    ProductDetailResponse getPublicProductBySlug(String slug);
    List<CategoryDto> listPublicCategories();
    List<ProductDto> listAllProductsAdmin();
    List<CategoryDto> listAllCategoriesAdmin();
    ProductDto saveProduct(Long id, SaveProductRequest req, String actorEmail);
    void deleteProduct(Long id, String actorEmail);
    CategoryDto saveCategory(Long id, SaveCategoryRequest req, String actorEmail);
    void deleteCategory(Long id, String actorEmail);
    List<DropCollectionDto> listPublicDrops();
    List<DropCollectionDto> listPublicNewArrivalDrops();
    List<DropCollectionDto> listAllDropsAdmin();
    DropCollectionDto saveDrop(Long id, SaveDropCollectionRequest req, String actorEmail);
    DropCollectionDto setDropNewArrival(Long id, boolean newArrival, String actorEmail);
    void deleteDrop(Long id, String actorEmail);
}