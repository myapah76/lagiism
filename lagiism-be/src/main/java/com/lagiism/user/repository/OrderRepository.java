package com.lagiism.user.repository;

import com.lagiism.user.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findAllByUserIdOrderByCreatedAtDesc(Long userId);
    List<Order> findAllByOrderByCreatedAtDesc();
    Optional<Order> findByPayosOrderCode(Long payosOrderCode);
    Optional<Order> findByOrderCode(String orderCode);
    List<Order> findAllByPaymentStatusAndPayosExpiredAtBefore(String paymentStatus, Instant cutoff);
}
