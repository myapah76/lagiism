package com.lagiism.inventory.repository;

import com.lagiism.inventory.entity.ProductSizeInventory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductSizeInventoryRepository extends JpaRepository<ProductSizeInventory, Long> {
    List<ProductSizeInventory> findAllByProductId(Long productId);
    Optional<ProductSizeInventory> findByProductIdAndSizeIgnoreCase(Long productId, String size);
}
