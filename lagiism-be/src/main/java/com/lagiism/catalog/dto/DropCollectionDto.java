package com.lagiism.catalog.dto;

import java.util.List;

public record DropCollectionDto(
        Long id,
        String code,
        String name,
        String subtitle,
        String description,
        boolean newArrival,
        boolean active,
        int sortOrder,
        List<DropLookbookItemDto> lookbookImages
) {}
