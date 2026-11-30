package com.lagiism.analytics.service;

import com.lagiism.analytics.dto.RecordVisitRequest;
import com.lagiism.analytics.dto.VisitSummaryDto;
import com.lagiism.analytics.entity.SiteVisit;
import com.lagiism.analytics.repository.SiteVisitRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class VisitAnalyticsService {

    private final SiteVisitRepository siteVisitRepository;

    @Transactional
    public void recordVisit(RecordVisitRequest request) {
        String rawVisitorId = request != null && request.getVisitorId() != null
                ? request.getVisitorId().trim()
                : "";
        String visitorId = rawVisitorId.isEmpty()
                ? UUID.randomUUID().toString()
                : rawVisitorId.substring(0, Math.min(rawVisitorId.length(), 64));

        String rawPath = request != null && request.getPath() != null
                ? request.getPath().trim()
                : "/";
        String path = rawPath.isEmpty()
                ? "/"
                : rawPath.substring(0, Math.min(rawPath.length(), 255));

        Instant now = Instant.now();
        SiteVisit visit = SiteVisit.builder()
                .visitorId(visitorId)
                .path(path)
                .visitDate(LocalDate.ofInstant(now, ZoneOffset.UTC))
                .visitedAt(now)
                .build();

        siteVisitRepository.save(visit);
    }

    @Transactional(readOnly = true)
    public VisitSummaryDto getSummary() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        return VisitSummaryDto.builder()
                .totalVisits(siteVisitRepository.count())
                .uniqueVisitors(siteVisitRepository.countDistinctVisitors())
                .todayVisits(siteVisitRepository.countByVisitDate(today))
                .todayUniqueVisitors(siteVisitRepository.countDistinctVisitorsByVisitDate(today))
                .build();
    }
}
