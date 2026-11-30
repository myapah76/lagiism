package com.lagiism.cloudinary.controller;

import com.lagiism.cloudinary.CloudinaryService;
import com.lagiism.cloudinary.dto.CloudinaryConfigDto;
import com.lagiism.cloudinary.dto.UpdateCloudinaryConfigRequest;
import com.lagiism.shared.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/cloudinary")
@RequiredArgsConstructor
public class AdminCloudinaryController {

    private final CloudinaryService cloudinaryService;

    @GetMapping
    public ApiResponse<CloudinaryConfigDto> getConfig() {
        return ApiResponse.ok(cloudinaryService.getConfigDto());
    }

    @PutMapping
    public ApiResponse<CloudinaryConfigDto> updateConfig(
            @Valid @RequestBody UpdateCloudinaryConfigRequest request,
            Authentication authentication) {
        return ApiResponse.ok(
                "Cloudinary configuration updated",
                cloudinaryService.updateConfig(request, authentication.getName())
        );
    }
}
