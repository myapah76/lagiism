package com.lagiism.cloudinary.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CloudinaryConfigDto {
    private Long id;
    private String cloudName;
    private String apiKey;
    private boolean hasApiSecret;
    private String folderPrefix;
    private boolean enabled;
    private String source;
    private Instant updatedAt;
}
