package com.lagiism.user.controller;

import com.lagiism.shared.ApiResponse;
import com.lagiism.user.dto.AdminCreateOrderRequest;
import com.lagiism.user.dto.MarkOrderPaidRequest;
import com.lagiism.user.dto.OrderDto;
import com.lagiism.user.dto.ResizeOrderRequest;
import com.lagiism.user.dto.UpdateOrderCustomerInfoRequest;
import com.lagiism.user.dto.UpdateOrderStatusRequest;
import com.lagiism.user.dto.UpdateOrderTrackingRequest;
import com.lagiism.user.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/orders")
@RequiredArgsConstructor
public class AdminOrderController {

    private final UserProfileService userProfileService;

    @GetMapping
    public ApiResponse<List<OrderDto>> listAllOrders() {
        return ApiResponse.ok(userProfileService.listAllOrdersAdmin());
    }

    @GetMapping("/user/{userId}")
    public ApiResponse<List<OrderDto>> listOrdersByUser(@PathVariable Long userId) {
        return ApiResponse.ok(userProfileService.listOrdersByUserIdAdmin(userId));
    }

    @PostMapping
    public ApiResponse<OrderDto> createOrder(@Valid @RequestBody AdminCreateOrderRequest request,
                                             Authentication authentication) {
        return ApiResponse.ok("Order created", userProfileService.createOrderByAdmin(request, authentication.getName()));
    }

    @PutMapping("/{id}/status")
    public ApiResponse<OrderDto> updateStatus(@PathVariable Long id,
                                              @Valid @RequestBody UpdateOrderStatusRequest request,
                                              Authentication authentication) {
        return ApiResponse.ok("Order status updated",
                userProfileService.updateOrderStatus(id, request, authentication.getName()));
    }

    @PutMapping("/{id}/tracking")
    public ApiResponse<OrderDto> updateTracking(@PathVariable Long id,
                                                @RequestBody UpdateOrderTrackingRequest request,
                                                Authentication authentication) {
        return ApiResponse.ok("Shipping tracking updated",
                userProfileService.updateOrderTracking(id, request, authentication.getName()));
    }

    @PutMapping("/{id}/customer-info")
    public ApiResponse<OrderDto> updateCustomerInfo(@PathVariable Long id,
                                                    @Valid @RequestBody UpdateOrderCustomerInfoRequest request,
                                                    Authentication authentication) {
        return ApiResponse.ok("Order customer information updated",
                userProfileService.updateOrderCustomerInfo(id, request, authentication.getName()));
    }

    @PutMapping("/{id}/resize")
    public ApiResponse<OrderDto> resizeOrder(@PathVariable Long id,
                                             @Valid @RequestBody ResizeOrderRequest request,
                                             Authentication authentication) {
        return ApiResponse.ok("Order resized",
                userProfileService.resizeOrderByAdmin(id, request, authentication.getName()));
    }

    @PostMapping("/{id}/payment/sync")
    public ApiResponse<OrderDto> syncPayment(@PathVariable Long id, Authentication authentication) {
        return ApiResponse.ok("Payment synced",
                userProfileService.syncOrGeneratePayosAdmin(id, authentication.getName()));
    }

    @PostMapping("/{id}/payment/mark-paid")
    public ApiResponse<OrderDto> markPaymentPaid(@PathVariable Long id,
                                                 @Valid @RequestBody MarkOrderPaidRequest request,
                                                 Authentication authentication) {
        return ApiResponse.ok("Order marked as paid",
                userProfileService.markOrderPaidByAdmin(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deleteOrder(@PathVariable Long id, Authentication authentication) {
        userProfileService.deleteOrderByAdmin(id, authentication.getName());
        return ApiResponse.ok("Order permanently deleted", null);
    }
}
