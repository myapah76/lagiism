package com.lagiism.cloudinary.repository;

import com.lagiism.cloudinary.entity.CloudinaryConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CloudinaryConfigRepository extends JpaRepository<CloudinaryConfig, Long> {
    Optional<CloudinaryConfig> findTopByOrderByIdDesc();
}
