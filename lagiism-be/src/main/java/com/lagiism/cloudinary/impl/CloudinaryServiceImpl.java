package com.lagiism.cloudinary.impl;

import com.lagiism.cloudinary.*;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.lagiism.account.service.AuditLogService;
import com.lagiism.cloudinary.dto.CloudinaryConfigDto;
import com.lagiism.cloudinary.dto.UpdateCloudinaryConfigRequest;
import com.lagiism.cloudinary.entity.CloudinaryConfig;
import com.lagiism.cloudinary.repository.CloudinaryConfigRepository;
import com.lagiism.email.service.AesGcmCryptoService;
import com.lagiism.shared.BadRequestException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;

/**
 * Dynamic & Safe Cloudinary media service:
 * - Resolves credentials from encrypted PostgreSQL config first, falling back to environment variables.
 * - Always uploads the new asset first and deletes oldPublicId only after the new upload succeeds.
 */
@Service
public class CloudinaryServiceImpl implements CloudinaryService {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryServiceImpl.class);

    private final CloudinaryConfigRepository configRepository;
    private final AesGcmCryptoService cryptoService;
    private final AuditLogService auditLogService;
    private final String envCloudName;
    private final String envApiKey;
    private final String envApiSecret;

    public CloudinaryServiceImpl(
            CloudinaryConfigRepository configRepository,
            AesGcmCryptoService cryptoService,
            AuditLogService auditLogService,
            @Value("${app.cloudinary.cloud-name:}") String envCloudName,
            @Value("${app.cloudinary.api-key:}") String envApiKey,
            @Value("${app.cloudinary.api-secret:}") String envApiSecret
    ) {
        this.configRepository = configRepository;
        this.cryptoService = cryptoService;
        this.auditLogService = auditLogService;
        this.envCloudName = envCloudName;
        this.envApiKey = envApiKey;
        this.envApiSecret = envApiSecret;
    }

    private record ActiveClient(Cloudinary client, String folderPrefix) {}

    private Optional<ActiveClient> resolveActiveClient() {
        Optional<CloudinaryConfig> dbConfigOpt = configRepository.findTopByOrderByIdDesc();
        if (dbConfigOpt.isPresent()) {
            CloudinaryConfig cfg = dbConfigOpt.get();
            if (!cfg.isEnabled()) {
                return Optional.empty();
            }
            String secret = cryptoService.decrypt(cfg.getApiSecretEncrypted());
            Cloudinary client = new Cloudinary(ObjectUtils.asMap(
                    "cloud_name", cfg.getCloudName(),
                    "api_key", cfg.getApiKey(),
                    "api_secret", secret,
                    "secure", true
            ));
            String prefix = cfg.getFolderPrefix() != null && !cfg.getFolderPrefix().isBlank()
                    ? cfg.getFolderPrefix().trim()
                    : "lagiism";
            return Optional.of(new ActiveClient(client, prefix));
        }

        if (!envCloudName.isBlank() && !envApiKey.isBlank() && !envApiSecret.isBlank()) {
            Cloudinary client = new Cloudinary(ObjectUtils.asMap(
                    "cloud_name", envCloudName,
                    "api_key", envApiKey,
                    "api_secret", envApiSecret,
                    "secure", true
            ));
            return Optional.of(new ActiveClient(client, "lagiism"));
        }

        return Optional.empty();
    }

    @Transactional(readOnly = true)
    public CloudinaryConfigDto getConfigDto() {
        Optional<CloudinaryConfig> dbConfigOpt = configRepository.findTopByOrderByIdDesc();
        if (dbConfigOpt.isPresent()) {
            CloudinaryConfig cfg = dbConfigOpt.get();
            return CloudinaryConfigDto.builder()
                    .id(cfg.getId())
                    .cloudName(cfg.getCloudName())
                    .apiKey(cfg.getApiKey())
                    .hasApiSecret(cfg.getApiSecretEncrypted() != null && !cfg.getApiSecretEncrypted().isBlank())
                    .folderPrefix(cfg.getFolderPrefix())
                    .enabled(cfg.isEnabled())
                    .source("DATABASE")
                    .updatedAt(cfg.getUpdatedAt())
                    .build();
        }

        boolean envReady = !envCloudName.isBlank() && !envApiKey.isBlank() && !envApiSecret.isBlank();
        return CloudinaryConfigDto.builder()
                .cloudName(envCloudName)
                .apiKey(envApiKey)
                .hasApiSecret(envReady)
                .folderPrefix("lagiism")
                .enabled(envReady)
                .source(envReady ? "ENV" : "UNCONFIGURED")
                .build();
    }

    @Transactional
    public CloudinaryConfigDto updateConfig(UpdateCloudinaryConfigRequest request, String actorEmail) {
        CloudinaryConfig config = configRepository.findTopByOrderByIdDesc()
                .orElseGet(CloudinaryConfig::new);

        config.setCloudName(request.getCloudName().trim());
        config.setApiKey(request.getApiKey().trim());

        String prefix = request.getFolderPrefix() != null && !request.getFolderPrefix().isBlank()
                ? request.getFolderPrefix().trim()
                : "lagiism";
        config.setFolderPrefix(prefix);
        config.setEnabled(request.isEnabled());

        if (request.getApiSecret() != null && !request.getApiSecret().isBlank()) {
            config.setApiSecretEncrypted(cryptoService.encrypt(request.getApiSecret().trim()));
        } else if (config.getApiSecretEncrypted() == null || config.getApiSecretEncrypted().isBlank()) {
            if (!envApiSecret.isBlank()) {
                config.setApiSecretEncrypted(cryptoService.encrypt(envApiSecret));
            } else {
                throw new BadRequestException("Cloudinary API Secret is required for initial configuration");
            }
        }

        config.setUpdatedAt(Instant.now());
        CloudinaryConfig saved = configRepository.save(config);
        auditLogService.record(actorEmail, "UPDATE_CLOUDINARY_CONFIG", "CLOUDINARY",
                String.valueOf(saved.getId()), "cloud=" + saved.getCloudName());

        return CloudinaryConfigDto.builder()
                .id(saved.getId())
                .cloudName(saved.getCloudName())
                .apiKey(saved.getApiKey())
                .hasApiSecret(true)
                .folderPrefix(saved.getFolderPrefix())
                .enabled(saved.isEnabled())
                .source("DATABASE")
                .updatedAt(saved.getUpdatedAt())
                .build();
    }

    public CloudinaryUploadResult upload(MultipartFile file, String folder) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Image file must not be empty");
        }
        ActiveClient active = resolveActiveClient()
                .orElseThrow(() -> new BadRequestException(
                        "Cloudinary is not configured or disabled. Configure it in Admin -> Integrations -> Cloudinary."
                ));
        try {
            String targetFolder = active.folderPrefix() + "/" + (folder != null && !folder.isBlank() ? folder : "uploads");
            @SuppressWarnings("unchecked")
            Map<String, Object> result = active.client().uploader().upload(
                    file.getBytes(),
                    ObjectUtils.asMap(
                            "folder", targetFolder,
                            "resource_type", "image"
                    )
            );
            String secureUrl = String.valueOf(result.get("secure_url"));
            String publicId = String.valueOf(result.get("public_id"));
            return new CloudinaryUploadResult(secureUrl, publicId);
        } catch (Exception e) {
            log.error("Cloudinary upload failed: {}", e.getMessage(), e);
            String msg = e.getMessage() != null && !e.getMessage().isBlank()
                    ? e.getMessage()
                    : "Failed to upload image";
            throw new BadRequestException(msg);
        }
    }

    public CloudinaryUploadResult replace(MultipartFile newFile, String folder, String oldPublicId) {
        CloudinaryUploadResult uploaded = upload(newFile, folder);
        if (oldPublicId != null && !oldPublicId.isBlank() && !oldPublicId.equals(uploaded.publicId())) {
            deleteQuietly(oldPublicId);
        }
        return uploaded;
    }

    public void deleteQuietly(String publicId) {
        if (publicId == null || publicId.isBlank()) {
            return;
        }
        resolveActiveClient().ifPresent(active -> {
            try {
                active.client().uploader().destroy(publicId, ObjectUtils.emptyMap());
            } catch (Exception e) {
                log.warn("Failed to delete old Cloudinary asset {}: {}", publicId, e.getMessage());
            }
        });
    }
}
