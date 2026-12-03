package com.lagiism.catalog.repository;

import com.lagiism.catalog.entity.DropCollection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DropCollectionRepository extends JpaRepository<DropCollection, Long> {
    List<DropCollection> findAllByOrderBySortOrderAscIdAsc();
    List<DropCollection> findAllByActiveTrueOrderBySortOrderAscIdAsc();
    List<DropCollection> findAllByActiveTrueAndNewArrivalTrueOrderBySortOrderAscIdAsc();
    Optional<DropCollection> findByCodeIgnoreCase(String code);
}
