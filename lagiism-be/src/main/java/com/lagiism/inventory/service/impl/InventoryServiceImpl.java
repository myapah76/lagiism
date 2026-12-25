package com.lagiism.inventory.service.impl;

import com.lagiism.account.service.AuditLogService;
import com.lagiism.catalog.entity.Product;
import com.lagiism.catalog.repository.ProductRepository;
import com.lagiism.inventory.dto.ProductInventoryDto;
import com.lagiism.inventory.dto.SizeInventoryDto;
import com.lagiism.inventory.dto.UpdateInventoryRequest;
import com.lagiism.inventory.entity.ProductSizeInventory;
import com.lagiism.inventory.repository.ProductSizeInventoryRepository;
import com.lagiism.inventory.service.InventoryService;
import com.lagiism.shared.ResourceNotFoundException;
import com.lagiism.user.entity.Order;
import com.lagiism.user.entity.OrderItem;
import com.lagiism.user.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class InventoryServiceImpl implements InventoryService {

    private final ProductRepository productRepository;
    private final ProductSizeInventoryRepository inventoryRepository;
    private final OrderRepository orderRepository;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public List<ProductInventoryDto> listInventory() {
        List<Product> products = productRepository.findAllByOrderBySortOrderAsc();
        List<ProductSizeInventory> allRows = inventoryRepository.findAll();
        List<Order> allOrders = orderRepository.findAll();

        // Map (productId -> (UPPER_SIZE -> stockQuantity))
        Map<Long, Map<String, Integer>> stockByProduct = new HashMap<>();
        for (ProductSizeInventory row : allRows) {
            if (row.getProduct() == null || row.getSize() == null) continue;
            stockByProduct
                    .computeIfAbsent(row.getProduct().getId(), k -> new HashMap<>())
                    .put(row.getSize().trim().toUpperCase(), Math.max(0, row.getStockQuantity()));
        }

        // Map (LOWER_SLUG + "::" + UPPER_SIZE -> activeOrdered / delivered)
        Map<String, Integer> activeOrdered = new HashMap<>();
        Map<String, Integer> delivered = new HashMap<>();
        for (Order order : allOrders) {
            String status = order.getStatus() != null ? order.getStatus().trim().toUpperCase() : "PENDING";
            if ("CANCELLED".equals(status)) continue;
            boolean isDelivered = "DELIVERED".equals(status);
            for (OrderItem item : order.getItems()) {
                if (item.getProductSlug() == null || item.getSize() == null) continue;
                String key = item.getProductSlug().trim().toLowerCase() + "::" + item.getSize().trim().toUpperCase();
                if (isDelivered) {
                    delivered.merge(key, item.getQuantity(), Integer::sum);
                } else {
                    activeOrdered.merge(key, item.getQuantity(), Integer::sum);
                }
            }
        }

        List<ProductInventoryDto> result = new ArrayList<>();
        for (Product product : products) {
            LinkedHashSet<String> sizeSet = new LinkedHashSet<>();
            if (product.getSizesCsv() != null && !product.getSizesCsv().isBlank()) {
                for (String token : product.getSizesCsv().split(",")) {
                    String s = token.trim().toUpperCase();
                    if (!s.isEmpty()) sizeSet.add(s);
                }
            }
            Map<String, Integer> prodStockMap = stockByProduct.getOrDefault(product.getId(), Map.of());
            sizeSet.addAll(prodStockMap.keySet());
            if (sizeSet.isEmpty()) {
                sizeSet.addAll(List.of("1", "2", "3", "4"));
            }

            List<SizeInventoryDto> sizeDtos = new ArrayList<>();
            int totalStock = 0;
            int totalActive = 0;
            int totalDelivered = 0;
            String slugLower = product.getSlug() != null ? product.getSlug().trim().toLowerCase() : "";

            for (String size : sizeSet) {
                int stock = prodStockMap.getOrDefault(size, 0);
                String orderKey = slugLower + "::" + size;
                int activeQty = activeOrdered.getOrDefault(orderKey, 0);
                int delivQty = delivered.getOrDefault(orderKey, 0);
                totalStock += stock;
                totalActive += activeQty;
                totalDelivered += delivQty;
                sizeDtos.add(new SizeInventoryDto(size, stock, activeQty, delivQty));
            }

            result.add(new ProductInventoryDto(
                    product.getId(),
                    product.getSlug(),
                    product.getSku(),
                    product.getName(),
                    product.getCategoryCode(),
                    product.getColorName(),
                    product.getImageUrl(),
                    product.isActive(),
                    product.isOutOfStock(),
                    totalStock,
                    totalActive,
                    totalDelivered,
                    sizeDtos
            ));
        }

        return result;
    }

    @Override
    @Transactional
    public List<ProductInventoryDto> updateInventory(UpdateInventoryRequest request, String actorEmail) {
        int updatedCount = 0;
        for (UpdateInventoryRequest.Item item : request.items()) {
            Product product = productRepository.findById(item.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + item.productId()));
            String normalizedSize = item.size().trim().toUpperCase();
            int safeQty = Math.max(0, item.stockQuantity());

            ProductSizeInventory row = inventoryRepository
                    .findByProductIdAndSizeIgnoreCase(product.getId(), normalizedSize)
                    .orElseGet(() -> ProductSizeInventory.builder()
                            .product(product)
                            .size(normalizedSize)
                            .stockQuantity(0)
                            .build());
            row.setSize(normalizedSize);
            row.setStockQuantity(safeQty);
            inventoryRepository.save(row);
            updatedCount += 1;
        }
        auditLogService.record(actorEmail, "INVENTORY_UPDATED", "INVENTORY", "BULK",
                "Updated " + updatedCount + " product-size stock record(s)");
        return listInventory();
    }

    @Override
    @Transactional
    public void adjustStockBySlugAndSize(String productSlug, String size, int delta) {
        if (productSlug == null || productSlug.isBlank() || size == null || size.isBlank() || delta == 0) {
            return;
        }
        productRepository.findBySlugIgnoreCase(productSlug.trim()).ifPresent(product -> {
            String normalizedSize = size.trim().toUpperCase();
            Optional<ProductSizeInventory> existingOpt =
                    inventoryRepository.findByProductIdAndSizeIgnoreCase(product.getId(), normalizedSize);
            if (existingOpt.isEmpty()) {
                // Only create a row automatically when restoring stock (+delta) or if already tracked
                if (delta > 0) {
                    inventoryRepository.save(ProductSizeInventory.builder()
                            .product(product)
                            .size(normalizedSize)
                            .stockQuantity(delta)
                            .build());
                }
                return;
            }
            ProductSizeInventory row = existingOpt.get();
            int nextQty = Math.max(0, row.getStockQuantity() + delta);
            row.setStockQuantity(nextQty);
            inventoryRepository.save(row);
        });
    }
}
