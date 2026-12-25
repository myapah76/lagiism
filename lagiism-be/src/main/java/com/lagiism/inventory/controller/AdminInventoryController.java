package com.lagiism.inventory.controller;

import com.lagiism.inventory.dto.ProductInventoryDto;
import com.lagiism.inventory.dto.UpdateInventoryRequest;
import com.lagiism.inventory.service.InventoryService;
import com.lagiism.shared.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/inventory")
@RequiredArgsConstructor
public class AdminInventoryController {

    private final InventoryService inventoryService;

    @GetMapping
    public ApiResponse<List<ProductInventoryDto>> listInventory() {
        return ApiResponse.ok(inventoryService.listInventory());
    }

    @PutMapping
    public ApiResponse<List<ProductInventoryDto>> updateInventory(
            @Valid @RequestBody UpdateInventoryRequest request,
            Authentication authentication
    ) {
        return ApiResponse.ok(
                "Inventory updated",
                inventoryService.updateInventory(request, authentication.getName())
        );
    }
}
