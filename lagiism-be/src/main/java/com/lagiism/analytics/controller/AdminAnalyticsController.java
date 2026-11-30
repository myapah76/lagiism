package com.lagiism.analytics.controller;

import com.lagiism.analytics.dto.VisitSummaryDto;
import com.lagiism.analytics.service.VisitAnalyticsService;
import com.lagiism.shared.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/analytics")
@RequiredArgsConstructor
public class AdminAnalyticsController {

    private final VisitAnalyticsService visitAnalyticsService;

    @GetMapping("/visits")
    public ApiResponse<VisitSummaryDto> getVisitSummary() {
        return ApiResponse.ok("Visit analytics loaded", visitAnalyticsService.getSummary());
    }
}
