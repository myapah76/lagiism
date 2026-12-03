package com.lagiism.catalog.controller;

import com.lagiism.catalog.dto.CategoryDto;
import com.lagiism.catalog.dto.DropCollectionDto;
import com.lagiism.catalog.dto.ProductDto;
import com.lagiism.catalog.service.CatalogService;
import com.lagiism.shared.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/public/catalog")
@RequiredArgsConstructor
public class PublicCatalogController {

    private static final CacheControl PUBLIC_CATALOG_CACHE = CacheControl.maxAge(60, TimeUnit.SECONDS)
            .cachePublic()
            .staleWhileRevalidate(300, TimeUnit.SECONDS);

    private final CatalogService catalogService;

    @GetMapping("/products")
    public ResponseEntity<ApiResponse<List<ProductDto>>> listProducts(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String drop
    ) {
        return ResponseEntity.ok()
                .cacheControl(PUBLIC_CATALOG_CACHE)
                .body(ApiResponse.ok(catalogService.listPublicProducts(category, drop)));
    }

    @GetMapping("/products/{slug}")
    public ResponseEntity<ApiResponse<ProductDto>> getProduct(@PathVariable String slug) {
        return ResponseEntity.ok()
                .cacheControl(PUBLIC_CATALOG_CACHE)
                .body(ApiResponse.ok(catalogService.getPublicProductBySlug(slug)));
    }

    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<CategoryDto>>> listCategories() {
        return ResponseEntity.ok()
                .cacheControl(PUBLIC_CATALOG_CACHE)
                .body(ApiResponse.ok(catalogService.listPublicCategories()));
    }

    @GetMapping("/drops")
    public ResponseEntity<ApiResponse<List<DropCollectionDto>>> listDrops() {
        return ResponseEntity.ok()
                .cacheControl(PUBLIC_CATALOG_CACHE)
                .body(ApiResponse.ok(catalogService.listPublicDrops()));
    }

    @GetMapping("/new-arrivals")
    public ResponseEntity<ApiResponse<List<DropCollectionDto>>> listNewArrivalDrops() {
        return ResponseEntity.ok()
                .cacheControl(PUBLIC_CATALOG_CACHE)
                .body(ApiResponse.ok(catalogService.listPublicNewArrivalDrops()));
    }
}
