package com.lagiism.voucher.controller;

import com.lagiism.shared.ApiResponse;
import com.lagiism.voucher.dto.VoucherCheckRequest;
import com.lagiism.voucher.dto.VoucherCheckResponse;
import com.lagiism.voucher.dto.VoucherDto;
import com.lagiism.voucher.service.VoucherService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/public/vouchers")
@RequiredArgsConstructor
@Tag(name = "Public Vouchers")
public class PublicVoucherController {

    private final VoucherService voucherService;

    @GetMapping
    @Operation(summary = "List active public vouchers available to all shoppers")
    public ApiResponse<List<VoucherDto>> listPublicVouchers() {
        return ApiResponse.ok(voucherService.listPublicVouchers());
    }

    @PostMapping("/check")
    @Operation(summary = "Validate a voucher code against current cart items and preview discount")
    public ApiResponse<VoucherCheckResponse> checkVoucher(@RequestBody VoucherCheckRequest request) {
        return ApiResponse.ok(voucherService.checkVoucher(request));
    }
}
