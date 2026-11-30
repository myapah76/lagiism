package com.lagiism.analytics.controller;

import com.lagiism.analytics.dto.RecordVisitRequest;
import com.lagiism.analytics.service.VisitAnalyticsService;
import com.lagiism.shared.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/analytics")
@RequiredArgsConstructor
public class PublicVisitController {

    private final VisitAnalyticsService visitAnalyticsService;

    @PostMapping("/visit")
    public ApiResponse<Void> recordVisit(@RequestBody(required = false) RecordVisitRequest request) {
        visitAnalyticsService.recordVisit(request);
        return ApiResponse.ok("Visit recorded", null);
    }
}
