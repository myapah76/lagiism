package com.lagiism.platform.dto;

import jakarta.validation.constraints.NotBlank;

public record SaveOrderPlatformRequest(
        @NotBlank(message = "Platform code is required") String code,
        @NotBlank(message = "Platform name is required") String name,
        Boolean active,
        Integer sortOrder
) {}
