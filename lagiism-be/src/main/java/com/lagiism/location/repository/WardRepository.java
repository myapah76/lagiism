package com.lagiism.location.repository;

import com.lagiism.location.entity.Ward;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface WardRepository extends JpaRepository<Ward, String> {

    @Query("""
            SELECT w FROM Ward w
            JOIN FETCH w.province p
            WHERE LOWER(CONCAT(COALESCE(w.fullNameEn, w.nameEn, w.name), ' ', COALESCE(p.fullNameEn, p.nameEn, p.name))) LIKE LOWER(CONCAT('%', :token, '%'))
               OR LOWER(CONCAT(COALESCE(w.codeName, ''), ' ', COALESCE(p.codeName, ''))) LIKE LOWER(CONCAT('%', :underscored, '%'))
            ORDER BY p.code ASC, w.code ASC
            """)
    List<Ward> searchByToken(@Param("token") String token,
                             @Param("underscored") String underscored,
                             Pageable pageable);

    @Query("SELECT w FROM Ward w JOIN FETCH w.province p WHERE w.provinceCode = :provinceCode ORDER BY w.code ASC")
    List<Ward> findAllByProvinceCodeWithProvince(@Param("provinceCode") String provinceCode);
}
