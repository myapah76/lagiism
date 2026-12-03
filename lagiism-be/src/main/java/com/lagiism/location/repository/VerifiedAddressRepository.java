package com.lagiism.location.repository;

import com.lagiism.location.entity.VerifiedAddress;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface VerifiedAddressRepository extends JpaRepository<VerifiedAddress, Long> {

    @Query("""
            SELECT v FROM VerifiedAddress v
            WHERE UPPER(v.countryId) = UPPER(:countryId)
              AND v.normalizedSearch LIKE CONCAT('%', :token, '%')
            ORDER BY v.usageCount DESC, v.updatedAt DESC
            """)
    List<VerifiedAddress> searchByCountryAndToken(@Param("countryId") String countryId,
                                                  @Param("token") String token,
                                                  Pageable pageable);

    Optional<VerifiedAddress> findFirstByCountryIdIgnoreCaseAndNormalizedSearch(String countryId, String normalizedSearch);
}
