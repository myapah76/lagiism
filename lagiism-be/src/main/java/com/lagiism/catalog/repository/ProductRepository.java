package com.lagiism.catalog.repository;

import com.lagiism.catalog.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {
    List<Product> findAllByActiveTrueOrderBySortOrderAsc();
    List<Product> findAllByActiveTrueAndCategoryCodeIgnoreCaseOrderBySortOrderAsc(String categoryCode);
    List<Product> findAllByActiveTrueAndDropCodeIgnoreCaseOrderBySortOrderAsc(String dropCode);
    List<Product> findAllByActiveTrueAndCategoryCodeIgnoreCaseAndDropCodeIgnoreCaseOrderBySortOrderAsc(String categoryCode, String dropCode);
    List<Product> findAllByOrderBySortOrderAsc();
    Optional<Product> findBySlugIgnoreCase(String slug);

    @Modifying
    @Query("UPDATE Product p SET p.categoryCode = :newCode WHERE UPPER(p.categoryCode) = UPPER(:oldCode)")
    int updateCategoryCode(@Param("oldCode") String oldCode, @Param("newCode") String newCode);
}
