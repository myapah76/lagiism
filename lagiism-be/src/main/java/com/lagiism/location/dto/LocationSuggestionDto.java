package com.lagiism.location.dto;

public record LocationSuggestionDto(
        String address,
        String streetLine,
        String adminLabel,
        String countryId,
        String provinceId,
        String districtId,
        String wardId
) {
}
