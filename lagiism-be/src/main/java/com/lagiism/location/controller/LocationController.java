package com.lagiism.location.controller;

import com.lagiism.location.dto.LocationSuggestionDto;
import com.lagiism.location.service.AddressAutocompleteService;
import com.lagiism.shared.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/locations")
@RequiredArgsConstructor
public class LocationController {

    private final AddressAutocompleteService addressAutocompleteService;

    @GetMapping("/autocomplete")
    public ApiResponse<List<LocationSuggestionDto>> autocomplete(
            @RequestParam(defaultValue = "VN") String countryId,
            @RequestParam(defaultValue = "") String query) {
        return ApiResponse.ok(addressAutocompleteService.autocomplete(countryId, query));
    }
}
