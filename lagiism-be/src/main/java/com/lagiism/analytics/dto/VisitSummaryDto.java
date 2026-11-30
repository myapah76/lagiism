package com.lagiism.analytics.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VisitSummaryDto {
    private long totalVisits;
    private long uniqueVisitors;
    private long todayVisits;
    private long todayUniqueVisitors;
}
