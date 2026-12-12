package com.lagiism.platform.service;

import com.lagiism.platform.dto.OrderPlatformDto;
import com.lagiism.platform.dto.SaveOrderPlatformRequest;

import java.util.List;

public interface OrderPlatformService {
    List<OrderPlatformDto> listAll();
    OrderPlatformDto create(SaveOrderPlatformRequest request, String actorEmail);
    OrderPlatformDto update(Long id, SaveOrderPlatformRequest request, String actorEmail);
    void delete(Long id, String actorEmail);
}