package com.lagiism.catalog.dto;

import jakarta.validation.constraints.NotBlank;

public record SaveDropCollectionRequest(
        @NotBlank String code,
        @NotBlank String name,
        String subtitle,
        String description,
        boolean newArrival,
        boolean active,
        int sortOrder
) {}
