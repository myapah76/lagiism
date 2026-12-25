package com.lagiism.inventory.service;

import com.lagiism.inventory.dto.ProductInventoryDto;
import com.lagiism.inventory.dto.UpdateInventoryRequest;

import java.util.List;

public interface InventoryService {
    List<ProductInventoryDto> listInventory();
    List<ProductInventoryDto> updateInventory(UpdateInventoryRequest request, String actorEmail);
    void adjustStockBySlugAndSize(String productSlug, String size, int delta);
}
