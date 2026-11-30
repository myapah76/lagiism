package com.lagiism.analytics.dto;

import lombok.Data;

@Data
public class RecordVisitRequest {
    private String visitorId;
    private String path;
}
