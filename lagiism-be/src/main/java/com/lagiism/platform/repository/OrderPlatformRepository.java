package com.lagiism.platform.repository;

import com.lagiism.platform.entity.OrderPlatform;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrderPlatformRepository extends JpaRepository<OrderPlatform, Long> {
    List<OrderPlatform> findAllByOrderBySortOrderAscIdAsc();
    Optional<OrderPlatform> findByCodeIgnoreCase(String code);
    boolean existsByCodeIgnoreCase(String code);
}
