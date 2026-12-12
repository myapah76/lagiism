import { API_ENDPOINTS } from '../constants/api';
import { apiDelete, apiGet, apiPost, apiPut } from '../lib/api-client';
import {
  SaveVoucherRequest,
  VoucherCheckRequest,
  VoucherCheckResponse,
  VoucherDto,
} from '../types/api';

export const voucherService = {
  listPublicVouchers(): Promise<VoucherDto[]> {
    return apiGet<VoucherDto[]>(API_ENDPOINTS.PUBLIC.VOUCHERS);
  },

  checkVoucher(payload: VoucherCheckRequest): Promise<VoucherCheckResponse> {
    return apiPost<VoucherCheckResponse>(API_ENDPOINTS.PUBLIC.VOUCHER_CHECK, payload);
  },

  listAdminVouchers(): Promise<VoucherDto[]> {
    return apiGet<VoucherDto[]>(API_ENDPOINTS.ADMIN.VOUCHERS);
  },

  createVoucher(payload: SaveVoucherRequest): Promise<VoucherDto> {
    return apiPost<VoucherDto>(API_ENDPOINTS.ADMIN.VOUCHERS, payload);
  },

  updateVoucher(id: number, payload: SaveVoucherRequest): Promise<VoucherDto> {
    return apiPut<VoucherDto>(`${API_ENDPOINTS.ADMIN.VOUCHERS}/${id}`, payload);
  },

  deleteVoucher(id: number): Promise<void> {
    return apiDelete<void>(`${API_ENDPOINTS.ADMIN.VOUCHERS}/${id}`);
  },
};
