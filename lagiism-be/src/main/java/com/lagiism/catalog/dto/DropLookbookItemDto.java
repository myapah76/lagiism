package com.lagiism.catalog.dto;

import java.util.List;

public record DropLookbookItemDto(
        String imageUrl,
        List<String> productSlugs
) {}
