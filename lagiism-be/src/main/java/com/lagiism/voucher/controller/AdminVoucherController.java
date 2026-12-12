package com.lagiism.voucher.controller;

import com.lagiism.shared.ApiResponse;
import com.lagiism.voucher.dto.SaveVoucherRequest;
import com.lagiism.voucher.dto.VoucherDto;
import com.lagiism.voucher.service.VoucherService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/vouchers")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN','STAFF')")
@Tag(name = "Admin Vouchers")
public class AdminVoucherController {

    private final VoucherService voucherService;

    @GetMapping
    @Operation(summary = "List all vouchers")
    public ApiResponse<List<VoucherDto>> listAll() {
        return ApiResponse.ok(voucherService.listAllAdmin());
    }

    @PostMapping
    @Operation(summary = "Create a voucher")
    public ApiResponse<VoucherDto> create(@Valid @RequestBody SaveVoucherRequest request, Authentication auth) {
        return ApiResponse.ok("Voucher created", voucherService.saveVoucher(null, request, auth.getName()));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a voucher")
    public ApiResponse<VoucherDto> update(
            @PathVariable Long id,
            @Valid @RequestBody SaveVoucherRequest request,
            Authentication auth
    ) {
        return ApiResponse.ok("Voucher updated", voucherService.saveVoucher(id, request, auth.getName()));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a voucher")
    public ApiResponse<Void> delete(@PathVariable Long id, Authentication auth) {
        voucherService.deleteVoucher(id, auth.getName());
        return ApiResponse.ok("Voucher deleted", null);
    }
}
