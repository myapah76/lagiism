package com.lagiism.platform.service.impl;

import com.lagiism.platform.service.*;

import com.lagiism.account.service.AuditLogService;
import com.lagiism.platform.dto.OrderPlatformDto;
import com.lagiism.platform.dto.SaveOrderPlatformRequest;
import com.lagiism.platform.entity.OrderPlatform;
import com.lagiism.platform.repository.OrderPlatformRepository;
import com.lagiism.shared.BadRequestException;
import com.lagiism.shared.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrderPlatformServiceImpl implements OrderPlatformService {

    private final OrderPlatformRepository platformRepository;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public List<OrderPlatformDto> listAll() {
        return platformRepository.findAllByOrderBySortOrderAscIdAsc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public OrderPlatformDto create(SaveOrderPlatformRequest request, String actorEmail) {
        String code = normalizeCode(request.code());
        if (platformRepository.existsByCodeIgnoreCase(code)) {
            throw new BadRequestException("Platform already exists: " + code);
        }
        int nextSort = request.sortOrder() != null
                ? request.sortOrder()
                : (int) platformRepository.count() + 1;

        Instant now = Instant.now();
        OrderPlatform entity = OrderPlatform.builder()
                .code(code)
                .name(request.name().trim())
                .isDefault(false)
                .active(request.active() == null || request.active())
                .sortOrder(nextSort)
                .createdAt(now)
                .updatedAt(now)
                .build();

        OrderPlatform saved = platformRepository.save(entity);
        auditLogService.record(actorEmail, "PLATFORM_CREATED", "PLATFORM", saved.getCode(),
                "Created order platform " + saved.getName());
        return toDto(saved);
    }

    @Transactional
    public OrderPlatformDto update(Long id, SaveOrderPlatformRequest request, String actorEmail) {
        OrderPlatform entity = platformRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Platform not found: " + id));

        if (!entity.isDefault()) {
            String nextCode = normalizeCode(request.code());
            if (!nextCode.equalsIgnoreCase(entity.getCode())
                    && platformRepository.existsByCodeIgnoreCase(nextCode)) {
                throw new BadRequestException("Platform code already exists: " + nextCode);
            }
            entity.setCode(nextCode);
            if (request.active() != null) {
                entity.setActive(request.active());
            }
        }

        entity.setName(request.name().trim());
        if (request.sortOrder() != null) {
            entity.setSortOrder(request.sortOrder());
        }
        entity.setUpdatedAt(Instant.now());

        OrderPlatform saved = platformRepository.save(entity);
        auditLogService.record(actorEmail, "PLATFORM_UPDATED", "PLATFORM", saved.getCode(),
                "Updated order platform " + saved.getName());
        return toDto(saved);
    }

    @Transactional
    public void delete(Long id, String actorEmail) {
        OrderPlatform entity = platformRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Platform not found: " + id));
        if (entity.isDefault()) {
            throw new BadRequestException("Default platform cannot be deleted: " + entity.getCode());
        }
        platformRepository.delete(entity);
        auditLogService.record(actorEmail, "PLATFORM_DELETED", "PLATFORM", entity.getCode(),
                "Deleted order platform " + entity.getName());
    }

    private String normalizeCode(String raw) {
        String cleaned = raw.trim().toUpperCase().replaceAll("[^A-Z0-9_\\s-]", "").replaceAll("[\\s-]+", "_");
        if (cleaned.isBlank()) {
            throw new BadRequestException("Invalid platform code");
        }
        return cleaned.substring(0, Math.min(cleaned.length(), 40));
    }

    private OrderPlatformDto toDto(OrderPlatform p) {
        return new OrderPlatformDto(
                p.getId(),
                p.getCode(),
                p.getName(),
                p.isDefault(),
                p.isActive(),
                p.getSortOrder(),
                p.getCreatedAt(),
                p.getUpdatedAt()
        );
    }
}
