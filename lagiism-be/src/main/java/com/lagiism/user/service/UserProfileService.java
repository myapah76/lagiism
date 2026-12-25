package com.lagiism.user.service;

import com.lagiism.user.dto.*;

import java.util.List;

public interface UserProfileService {
    UserProfileDto getProfile(String email);
    UserProfileDto updateProfile(String email, UpdateProfileRequest request);
    List<OrderDto> getOrderHistory(String email);
    OrderDto placeOrder(String email, CreateOrderRequest request);
    OrderDto placeGuestOrder(CreateOrderRequest request);
    OrderDto getPublicOrderByCodeAndToken(String orderCode, String token);
    List<OrderDto> listAllOrdersAdmin();
    List<OrderDto> listOrdersByUserIdAdmin(Long userId);
    OrderDto createOrderByAdmin(AdminCreateOrderRequest request, String actorEmail);
    OrderDto updateOrderStatus(Long orderId, UpdateOrderStatusRequest request, String actorEmail);
    void markOrderPaidByPayosCode(long payosOrderCode);
    OrderDto syncPaymentByOrderCode(String orderCode);
    OrderDto recreatePaymentQr(String orderCode);
    OrderDto cancelUnpaidOrder(String orderCode, String token);
    OrderDto syncOrGeneratePayosAdmin(Long orderId, String actorEmail);
    OrderDto markOrderPaidByAdmin(Long orderId, MarkOrderPaidRequest request, String actorEmail);
    void deleteOrderByAdmin(Long orderId, String actorEmail);
    int expireOverduePaymentQrs();
    OrderDto updateOrderTracking(Long orderId, UpdateOrderTrackingRequest request, String actorEmail);
    OrderDto updateOrderCustomerInfo(Long orderId, UpdateOrderCustomerInfoRequest request, String actorEmail);
    OrderDto resizeOrderByAdmin(Long orderId, ResizeOrderRequest request, String actorEmail);
}
