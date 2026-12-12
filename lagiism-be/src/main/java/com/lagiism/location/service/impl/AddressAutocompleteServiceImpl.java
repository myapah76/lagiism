package com.lagiism.location.service.impl;

import com.lagiism.location.service.*;

import com.lagiism.location.dto.LocationSuggestionDto;
import com.lagiism.location.entity.Province;
import com.lagiism.location.entity.VerifiedAddress;
import com.lagiism.location.entity.Ward;
import com.lagiism.location.repository.ProvinceRepository;
import com.lagiism.location.repository.VerifiedAddressRepository;
import com.lagiism.location.repository.WardRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class AddressAutocompleteServiceImpl implements AddressAutocompleteService {

    private static final int MAX_RESULTS = 8;

    private final VerifiedAddressRepository verifiedAddressRepository;
    private final WardRepository wardRepository;
    private final ProvinceRepository provinceRepository;
    private final GoongGeocoderClient goongClient;

    @Transactional
    public List<LocationSuggestionDto> autocomplete(String countryId, String rawQuery) {
        String country = (countryId == null || countryId.isBlank()) ? "VN" : countryId.trim().toUpperCase();
        String normalized = AddressNormalizationUtil.normalize(rawQuery);
        if (normalized.length() < 2) {
            return List.of();
        }

        List<String> tokens = AddressNormalizationUtil.tokenize(normalized);
        String anchorToken = tokens.stream()
                .max(Comparator.comparingInt(String::length))
                .orElse(normalized);

        Map<String, LocationSuggestionDto> deduped = new LinkedHashMap<>();

        // Tier 1: PostgreSQL Verified Street Address Cache (ordered by usage_count DESC)
        List<VerifiedAddress> cached = verifiedAddressRepository.searchByCountryAndToken(
                country, anchorToken, PageRequest.of(0, 40)
        );
        for (VerifiedAddress v : cached) {
            if (AddressNormalizationUtil.containsAllTokens(v.getNormalizedSearch(), tokens)) {
                LocationSuggestionDto dto = toDto(v);
                deduped.putIfAbsent(AddressNormalizationUtil.normalize(dto.address()), dto);
                if (deduped.size() >= MAX_RESULTS) {
                    return new ArrayList<>(deduped.values());
                }
            }
        }

        // Tier 2: Offline Administrative Unit Match (wards + provinces) for VN
        if ("VN".equals(country) && deduped.size() < MAX_RESULTS) {
            String underscored = anchorToken.replace(' ', '_');
            List<Ward> wardCandidates = wardRepository.searchByToken(
                    anchorToken, underscored, PageRequest.of(0, 80)
            );
            for (Ward w : wardCandidates) {
                Province p = w.getProvince();
                if (p == null) continue;
                String adminLabel = buildAdminLabel(w, p);
                String normAdmin = AddressNormalizationUtil.normalize(adminLabel);
                if (AddressNormalizationUtil.containsAllTokens(normAdmin, tokens)) {
                    LocationSuggestionDto dto = new LocationSuggestionDto(
                            adminLabel,
                            "",
                            adminLabel,
                            "VN",
                            p.getCode(),
                            null,
                            w.getCode()
                    );
                    deduped.putIfAbsent(normAdmin, dto);
                    if (deduped.size() >= MAX_RESULTS) {
                        break;
                    }
                }
            }
        }

        // Tier 3: Goong Street Geocoder Fallback when VN street-level query has < 5 DB hits
        if ("VN".equals(country)
                && deduped.size() < 5
                && goongClient.isConfigured()
                && AddressNormalizationUtil.looksLikeStreetQuery(rawQuery, tokens)) {
            List<GoongGeocoderClient.GoongPrediction> predictions =
                    goongClient.autocomplete(rawQuery, MAX_RESULTS - deduped.size());
            if (!predictions.isEmpty()) {
                List<Province> allProvinces = provinceRepository.findAllByOrderByCodeAsc();
                for (GoongGeocoderClient.GoongPrediction pred : predictions) {
                    LocationSuggestionDto resolved = resolveAndPersistGoongPrediction(pred, allProvinces);
                    if (resolved != null) {
                        deduped.putIfAbsent(AddressNormalizationUtil.normalize(resolved.address()), resolved);
                        if (deduped.size() >= MAX_RESULTS) {
                            break;
                        }
                    }
                }
            }
        }

        return new ArrayList<>(deduped.values());
    }

    @Transactional
    public void recordOrderAddress(String countryId,
                                   String streetLine,
                                   String adminLabel,
                                   String provinceCode,
                                   String districtCode,
                                   String wardCode) {
        if (streetLine == null || streetLine.isBlank()) {
            return;
        }
        String country = (countryId == null || countryId.isBlank()) ? "VN" : countryId.trim().toUpperCase();
        String trimmedStreet = streetLine.trim();
        String trimmedAdmin = (adminLabel != null && !adminLabel.isBlank()) ? adminLabel.trim() : "";
        String fullAddress = trimmedAdmin.isBlank() ? trimmedStreet : trimmedStreet + ", " + trimmedAdmin;
        String normalized = AddressNormalizationUtil.normalize(fullAddress);
        if (normalized.isBlank()) {
            return;
        }

        // Validate foreign keys cleanly before persisting
        String validProvinceCode = (provinceCode != null && !provinceCode.isBlank()
                && provinceRepository.existsById(provinceCode.trim()))
                ? provinceCode.trim()
                : null;
        String validWardCode = (wardCode != null && !wardCode.isBlank()
                && wardRepository.existsById(wardCode.trim()))
                ? wardCode.trim()
                : null;
        String validDistrictCode = (districtCode != null && !districtCode.isBlank())
                ? districtCode.trim()
                : null;

        try {
            Optional<VerifiedAddress> existing = verifiedAddressRepository
                    .findFirstByCountryIdIgnoreCaseAndNormalizedSearch(country, normalized);
            if (existing.isPresent()) {
                VerifiedAddress row = existing.get();
                row.setUsageCount(row.getUsageCount() + 1);
                if (row.getProvinceCode() == null && validProvinceCode != null) {
                    row.setProvinceCode(validProvinceCode);
                }
                if (row.getWardCode() == null && validWardCode != null) {
                    row.setWardCode(validWardCode);
                }
                verifiedAddressRepository.save(row);
            } else {
                verifiedAddressRepository.save(VerifiedAddress.builder()
                        .fullAddress(fullAddress)
                        .normalizedSearch(normalized)
                        .streetLine(trimmedStreet.length() > 255 ? trimmedStreet.substring(0, 255) : trimmedStreet)
                        .countryId(country)
                        .provinceCode(validProvinceCode)
                        .districtCode(validDistrictCode)
                        .wardCode(validWardCode)
                        .usageCount(1)
                        .build());
            }
        } catch (Exception e) {
            log.warn("Could not record verified address '{}': {}", fullAddress, e.getMessage());
        }
    }

    private LocationSuggestionDto resolveAndPersistGoongPrediction(
            GoongGeocoderClient.GoongPrediction pred,
            List<Province> allProvinces) {
        String streetLine = !pred.mainText().isBlank()
                ? pred.mainText()
                : pred.description().split(",")[0].trim();

        Province matchedProvince = matchProvince(pred.provinceText(), pred.description(), allProvinces);
        Ward matchedWard = null;
        if (matchedProvince != null) {
            List<Ward> wards = wardRepository.findAllByProvinceCodeWithProvince(matchedProvince.getCode());
            matchedWard = matchWard(pred.communeText(), pred.description(), wards);
        }

        String adminLabel;
        if (matchedWard != null && matchedProvince != null) {
            adminLabel = buildAdminLabel(matchedWard, matchedProvince);
        } else if (!pred.secondaryText().isBlank()) {
            adminLabel = pred.secondaryText();
        } else if (matchedProvince != null) {
            adminLabel = matchedProvince.getFullName();
        } else {
            adminLabel = "";
        }

        String fullAddress = adminLabel.isBlank() ? pred.description() : streetLine + ", " + adminLabel;
        recordOrderAddress(
                "VN",
                streetLine,
                adminLabel,
                matchedProvince != null ? matchedProvince.getCode() : null,
                null,
                matchedWard != null ? matchedWard.getCode() : null
        );

        return new LocationSuggestionDto(
                fullAddress,
                streetLine,
                adminLabel,
                "VN",
                matchedProvince != null ? matchedProvince.getCode() : null,
                null,
                matchedWard != null ? matchedWard.getCode() : null
        );
    }

    private Province matchProvince(String provinceText, String fullDesc, List<Province> provinces) {
        String target = AddressNormalizationUtil.normalize(
                provinceText != null && !provinceText.isBlank() ? provinceText : fullDesc
        );
        if (target.isBlank()) return null;
        for (Province p : provinces) {
            String pNorm = AddressNormalizationUtil.normalize(p.getName());
            String pFullNorm = AddressNormalizationUtil.normalize(p.getFullName());
            if (!pNorm.isBlank() && (target.contains(pNorm) || target.contains(pFullNorm))) {
                return p;
            }
        }
        return null;
    }

    private Ward matchWard(String communeText, String fullDesc, List<Ward> wards) {
        String target = AddressNormalizationUtil.normalize(
                communeText != null && !communeText.isBlank() ? communeText : fullDesc
        );
        if (target.isBlank()) return null;
        for (Ward w : wards) {
            String wNorm = AddressNormalizationUtil.normalize(w.getName());
            String wFullNorm = AddressNormalizationUtil.normalize(w.getFullName());
            if (!wNorm.isBlank() && (target.contains(wFullNorm) || target.contains(wNorm))) {
                return w;
            }
        }
        return null;
    }

    private LocationSuggestionDto toDto(VerifiedAddress v) {
        String street = v.getStreetLine() != null ? v.getStreetLine() : "";
        String full = v.getFullAddress();
        String adminLabel = full;
        if (!street.isBlank() && full.startsWith(street)) {
            adminLabel = full.substring(street.length()).replaceFirst("^\\s*,\\s*", "").trim();
        }
        return new LocationSuggestionDto(
                full,
                street,
                adminLabel,
                v.getCountryId(),
                v.getProvinceCode(),
                v.getDistrictCode(),
                v.getWardCode()
        );
    }

    private String buildAdminLabel(Ward w, Province p) {
        String wardName = (w.getFullName() != null && !w.getFullName().isBlank()) ? w.getFullName() : w.getName();
        String provName = (p.getFullName() != null && !p.getFullName().isBlank()) ? p.getFullName() : p.getName();
        return wardName + ", " + provName;
    }
}
