package com.lagiism.platform.controller;

import com.lagiism.platform.dto.OrderPlatformDto;
import com.lagiism.platform.dto.SaveOrderPlatformRequest;
import com.lagiism.platform.service.OrderPlatformService;
import com.lagiism.shared.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/platforms")
@RequiredArgsConstructor
public class AdminOrderPlatformController {

    private final OrderPlatformService platformService;

    @GetMapping
    public ApiResponse<List<OrderPlatformDto>> listPlatforms() {
        return ApiResponse.ok(platformService.listAll());
    }

    @PostMapping
    public ApiResponse<OrderPlatformDto> createPlatform(
            @Valid @RequestBody SaveOrderPlatformRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Platform created",
                platformService.create(request, authentication.getName()));
    }

    @PutMapping("/{id}")
    public ApiResponse<OrderPlatformDto> updatePlatform(
            @PathVariable Long id,
            @Valid @RequestBody SaveOrderPlatformRequest request,
            Authentication authentication) {
        return ApiResponse.ok("Platform updated",
                platformService.update(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deletePlatform(@PathVariable Long id, Authentication authentication) {
        platformService.delete(id, authentication.getName());
        return ApiResponse.ok("Platform deleted", null);
    }
}
