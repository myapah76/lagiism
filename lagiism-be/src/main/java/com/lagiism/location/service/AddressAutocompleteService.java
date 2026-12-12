package com.lagiism.location.service;

import com.lagiism.location.dto.LocationSuggestionDto;

import java.util.List;

public interface AddressAutocompleteService {
    List<LocationSuggestionDto> autocomplete(String countryId, String rawQuery);
    void recordOrderAddress(String countryId,
                            String streetLine,
                            String adminLabel,
                            String provinceCode,
                            String districtCode,
                            String wardCode);
}