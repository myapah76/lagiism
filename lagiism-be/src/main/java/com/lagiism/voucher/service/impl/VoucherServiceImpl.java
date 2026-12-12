package com.lagiism.voucher.service.impl;

import com.lagiism.account.service.AuditLogService;
import com.lagiism.catalog.entity.Product;
import com.lagiism.catalog.repository.ProductRepository;
import com.lagiism.shared.BadRequestException;
import com.lagiism.shared.ResourceNotFoundException;
import com.lagiism.voucher.dto.SaveVoucherRequest;
import com.lagiism.voucher.dto.VoucherCheckItemRequest;
import com.lagiism.voucher.dto.VoucherCheckRequest;
import com.lagiism.voucher.dto.VoucherCheckResponse;
import com.lagiism.voucher.dto.VoucherDto;
import com.lagiism.voucher.entity.Voucher;
import com.lagiism.voucher.mapper.VoucherMapper;
import com.lagiism.voucher.repository.VoucherRepository;
import com.lagiism.voucher.service.VoucherService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class VoucherServiceImpl implements VoucherService {

    private final VoucherRepository voucherRepository;
    private final ProductRepository productRepository;
    private final VoucherMapper voucherMapper;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public List<VoucherDto> listPublicVouchers() {
        Instant now = Instant.now();
        return voucherRepository.findAllByIsPublicTrueAndActiveTrueOrderByCreatedAtDesc().stream()
                .filter(v -> v.getStartsAt() == null || !now.isBefore(v.getStartsAt()))
                .filter(v -> v.getExpiresAt() == null || !now.isAfter(v.getExpiresAt()))
                .filter(v -> v.getUsageLimit() == null || v.getUsedCount() < v.getUsageLimit())
                .map(voucherMapper::toDto)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<VoucherDto> listAllAdmin() {
        return voucherRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(voucherMapper::toDto)
                .toList();
    }

    @Override
    @Transactional
    public VoucherDto saveVoucher(Long id, SaveVoucherRequest req, String actorEmail) {
        String normalizedCode = req.code().trim().toUpperCase().replaceAll("\\s+", "");
        voucherRepository.findByCodeIgnoreCase(normalizedCode).ifPresent(existing -> {
            if (id == null || !existing.getId().equals(id)) {
                throw new BadRequestException("Voucher code already exists: " + normalizedCode);
            }
        });
        if ("PERCENT".equalsIgnoreCase(req.discountType()) && req.discountValue() > 100) {
            throw new BadRequestException("Percentage discount cannot exceed 100%");
        }

        Voucher voucher = (id != null)
                ? voucherRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Voucher not found: " + id))
                : new Voucher();

        voucherMapper.applyRequest(voucher, req);
        Voucher saved = voucherRepository.save(voucher);
        auditLogService.record(actorEmail, id == null ? "VOUCHER_CREATED" : "VOUCHER_UPDATED",
                "VOUCHER", String.valueOf(saved.getId()), "Saved voucher " + saved.getCode());
        return voucherMapper.toDto(saved);
    }

    @Override
    @Transactional
    public void deleteVoucher(Long id, String actorEmail) {
        Voucher voucher = voucherRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Voucher not found: " + id));
        String code = voucher.getCode();
        voucherRepository.delete(voucher);
        auditLogService.record(actorEmail, "VOUCHER_DELETED", "VOUCHER", String.valueOf(id),
                "Deleted voucher " + code);
    }

    @Override
    @Transactional(readOnly = true)
    public VoucherCheckResponse checkVoucher(VoucherCheckRequest request) {
        if (request == null || request.code() == null || request.code().isBlank()) {
            return new VoucherCheckResponse(false, "", null, 0L, "Vui lòng nhập mã voucher.", List.of());
        }
        String code = request.code().trim().toUpperCase();
        Optional<Voucher> voucherOpt = voucherRepository.findByCodeIgnoreCase(code);
        if (voucherOpt.isEmpty()) {
            return new VoucherCheckResponse(false, code, null, 0L,
                    "Mã voucher không tồn tại: " + code, List.of());
        }
        return evaluate(voucherOpt.get(), request.items());
    }

    @Override
    @Transactional
    public AppliedVoucherResult validateAndConsumeVoucher(String rawCode, List<VoucherCheckItemRequest> items) {
        if (rawCode == null || rawCode.isBlank()) {
            return AppliedVoucherResult.none();
        }
        String code = rawCode.trim().toUpperCase();
        Voucher voucher = voucherRepository.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new BadRequestException("Mã voucher không tồn tại: " + code));
        VoucherCheckResponse eval = evaluate(voucher, items);
        if (!eval.valid()) {
            throw new BadRequestException(eval.message());
        }
        voucher.setUsedCount(voucher.getUsedCount() + 1);
        voucherRepository.save(voucher);
        return new AppliedVoucherResult(voucher.getCode(), eval.discountVnd());
    }

    private VoucherCheckResponse evaluate(Voucher voucher, List<VoucherCheckItemRequest> items) {
        Instant now = Instant.now();
        if (!voucher.isActive()) {
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    "Mã voucher " + voucher.getCode() + " hiện đang tạm ngưng.", List.of());
        }
        if (voucher.getStartsAt() != null && now.isBefore(voucher.getStartsAt())) {
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    "Mã voucher " + voucher.getCode() + " chưa tới thời gian áp dụng.", List.of());
        }
        if (voucher.getExpiresAt() != null && now.isAfter(voucher.getExpiresAt())) {
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    "Mã voucher " + voucher.getCode() + " đã hết hạn.", List.of());
        }
        if (voucher.getUsageLimit() != null && voucher.getUsedCount() >= voucher.getUsageLimit()) {
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    "Mã voucher " + voucher.getCode() + " đã hết lượt sử dụng.", List.of());
        }

        List<VoucherCheckItemRequest> safeItems = items != null ? items : List.of();
        long subtotal = 0L;
        Set<String> presentCategories = new HashSet<>();

        for (VoucherCheckItemRequest item : safeItems) {
            if (item == null || item.quantity() <= 0) continue;
            long price = item.unitPriceVnd();
            if (item.productSlug() != null && !item.productSlug().isBlank()) {
                Product p = productRepository.findBySlugIgnoreCase(item.productSlug().trim()).orElse(null);
                if (p != null) {
                    price = p.getPriceVnd();
                    if (p.getCategoryCode() != null && !p.getCategoryCode().isBlank()) {
                        presentCategories.add(p.getCategoryCode().trim().toUpperCase());
                    }
                    if (p.getSetSlot() != null && !"NONE".equalsIgnoreCase(p.getSetSlot().trim())) {
                        presentCategories.add(p.getSetSlot().trim().toUpperCase());
                    }
                }
            }
            if (item.categoryCode() != null && !item.categoryCode().isBlank()) {
                presentCategories.add(item.categoryCode().trim().toUpperCase());
            }
            subtotal += price * item.quantity();
        }

        if (subtotal <= 0) {
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    "Giỏ hàng đang trống.", List.of());
        }

        if (voucher.getMinOrderVnd() > 0 && subtotal < voucher.getMinOrderVnd()) {
            long remaining = voucher.getMinOrderVnd() - subtotal;
            return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                    String.format("Đơn hàng cần thêm %,d₫ để đạt tối thiểu %,d₫.", remaining, voucher.getMinOrderVnd()),
                    List.of());
        }

        List<String> requiredCats = voucherMapper.parseRequiredCategories(voucher.getRequiredCategoriesCsv());
        if (!requiredCats.isEmpty()) {
            List<String> missing = requiredCats.stream()
                    .filter(req -> !presentCategories.contains(req))
                    .toList();
            if (!missing.isEmpty()) {
                return new VoucherCheckResponse(false, voucher.getCode(), voucher.getTitle(), 0L,
                        "Cần thêm ít nhất 1 sản phẩm thuộc danh mục: " + String.join(", ", missing) + ".",
                        missing);
            }
        }

        long discount;
        if ("PERCENT".equalsIgnoreCase(voucher.getDiscountType())) {
            discount = Math.round(subtotal * (voucher.getDiscountValue() / 100.0));
            if (voucher.getMaxDiscountVnd() != null && voucher.getMaxDiscountVnd() > 0) {
                discount = Math.min(discount, voucher.getMaxDiscountVnd());
            }
        } else {
            discount = voucher.getDiscountValue();
        }
        discount = Math.min(discount, subtotal);

        return new VoucherCheckResponse(true, voucher.getCode(), voucher.getTitle(), discount,
                "Đã áp dụng mã " + voucher.getCode() + ".", List.of());
    }
}
