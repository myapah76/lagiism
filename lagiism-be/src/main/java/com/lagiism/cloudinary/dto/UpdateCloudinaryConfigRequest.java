package com.lagiism.cloudinary.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UpdateCloudinaryConfigRequest {
    @NotBlank(message = "Cloud Name is required")
    private String cloudName;

    @NotBlank(message = "API Key is required")
    private String apiKey;

    private String apiSecret;

    private String folderPrefix;

    private boolean enabled = true;
}
