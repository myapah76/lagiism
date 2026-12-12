package com.lagiism.voucher.mapper;

import com.lagiism.voucher.dto.SaveVoucherRequest;
import com.lagiism.voucher.dto.VoucherDto;
import com.lagiism.voucher.entity.Voucher;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Component
public class VoucherMapper {

    public VoucherDto toDto(Voucher v) {
        return new VoucherDto(
                v.getId(),
                v.getCode(),
                v.getTitle(),
                v.getDescription(),
                v.getDiscountType(),
                v.getDiscountValue(),
                v.getMaxDiscountVnd(),
                v.getMinOrderVnd(),
                parseRequiredCategories(v.getRequiredCategoriesCsv()),
                v.isPublic(),
                v.isActive(),
                v.getUsageLimit(),
                v.getUsedCount(),
                v.getStartsAt(),
                v.getExpiresAt(),
                v.getCreatedAt()
        );
    }

    public void applyRequest(Voucher v, SaveVoucherRequest req) {
        v.setCode(req.code().trim().toUpperCase().replaceAll("\\s+", ""));
        v.setTitle(req.title().trim());
        v.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        String type = (req.discountType() != null && "PERCENT".equalsIgnoreCase(req.discountType().trim()))
                ? "PERCENT"
                : "FIXED";
        v.setDiscountType(type);
        v.setDiscountValue(req.discountValue());
        v.setMaxDiscountVnd(req.maxDiscountVnd() != null && req.maxDiscountVnd() > 0 ? req.maxDiscountVnd() : null);
        v.setMinOrderVnd(Math.max(0L, req.minOrderVnd()));
        if (req.requiredCategories() == null || req.requiredCategories().isEmpty()) {
            v.setRequiredCategoriesCsv(null);
        } else {
            String csv = req.requiredCategories().stream()
                    .filter(s -> s != null && !s.isBlank())
                    .map(s -> s.trim().toUpperCase())
                    .distinct()
                    .collect(Collectors.joining(","));
            v.setRequiredCategoriesCsv(csv.isBlank() ? null : csv);
        }
        v.setPublic(req.isPublic());
        v.setActive(req.active());
        v.setUsageLimit(req.usageLimit() != null && req.usageLimit() > 0 ? req.usageLimit() : null);
        v.setStartsAt(req.startsAt());
        v.setExpiresAt(req.expiresAt());
    }

    public List<String> parseRequiredCategories(String csv) {
        if (csv == null || csv.isBlank()) {
            return Collections.emptyList();
        }
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .map(String::toUpperCase)
                .distinct()
                .toList();
    }
}
