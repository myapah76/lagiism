package com.lagiism.analytics.repository;

import com.lagiism.analytics.entity.SiteVisit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;

public interface SiteVisitRepository extends JpaRepository<SiteVisit, Long> {

    long countByVisitDate(LocalDate visitDate);

    @Query("select count(distinct v.visitorId) from SiteVisit v")
    long countDistinctVisitors();

    @Query("select count(distinct v.visitorId) from SiteVisit v where v.visitDate = :visitDate")
    long countDistinctVisitorsByVisitDate(@Param("visitDate") LocalDate visitDate);
}
