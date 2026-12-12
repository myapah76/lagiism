package com.lagiism.voucher.service;

import com.lagiism.voucher.dto.SaveVoucherRequest;
import com.lagiism.voucher.dto.VoucherCheckItemRequest;
import com.lagiism.voucher.dto.VoucherCheckRequest;
import com.lagiism.voucher.dto.VoucherCheckResponse;
import com.lagiism.voucher.dto.VoucherDto;

import java.util.List;

public interface VoucherService {

    List<VoucherDto> listPublicVouchers();

    List<VoucherDto> listAllAdmin();

    VoucherDto saveVoucher(Long id, SaveVoucherRequest req, String actorEmail);

    void deleteVoucher(Long id, String actorEmail);

    VoucherCheckResponse checkVoucher(VoucherCheckRequest request);

    AppliedVoucherResult validateAndConsumeVoucher(String rawCode, List<VoucherCheckItemRequest> items);

    record AppliedVoucherResult(String voucherCode, long discountVnd) {
        public static AppliedVoucherResult none() {
            return new AppliedVoucherResult(null, 0L);
        }
    }
}
