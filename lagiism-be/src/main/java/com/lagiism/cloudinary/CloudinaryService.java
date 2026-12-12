package com.lagiism.cloudinary;

import com.lagiism.cloudinary.dto.CloudinaryConfigDto;
import com.lagiism.cloudinary.dto.UpdateCloudinaryConfigRequest;
import org.springframework.web.multipart.MultipartFile;

public interface CloudinaryService {
    CloudinaryConfigDto getConfigDto();
    CloudinaryConfigDto updateConfig(UpdateCloudinaryConfigRequest request, String actorEmail);
    CloudinaryUploadResult upload(MultipartFile file, String folder);
    CloudinaryUploadResult replace(MultipartFile newFile, String folder, String oldPublicId);
    void deleteQuietly(String publicId);
}