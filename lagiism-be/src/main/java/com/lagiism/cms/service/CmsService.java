package com.lagiism.cms.service;

import com.lagiism.cms.dto.*;

import java.util.List;
import java.util.Map;

public interface CmsService {
    HomepageAggregateDto getPublicHomepage();
    CmsHeroDto updateHero(UpdateHeroRequest request, String actorEmail);
    List<CmsSectionDto> listAllSections();
    CmsSectionDto saveSection(Long id, SaveSectionRequest request, String actorEmail);
    void deleteSection(Long id, String actorEmail);
    List<CmsReviewDto> listAllReviews();
    CmsReviewDto saveReview(Long id, SaveReviewRequest request, String actorEmail);
    void deleteReview(Long id, String actorEmail);
    Map<String, String> updateSettings(Map<String, String> updates, String actorEmail);
}