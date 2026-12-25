import { API_ENDPOINTS, UPLOAD_TIMEOUT_MS } from '../constants/api';
import { apiDelete, apiGet, apiPost, apiPut } from '../lib/api-client';
import { compressImageIfNeeded } from '../utils/imageCompress';
import {
  AccountDto,
  AdminCreateOrderRequest,
  AuditLogDto,
  CloudinaryConfigDto,
  CloudinaryUploadResult,
  OrderDto,
  OrderPlatformDto,
  ProductInventoryDto,
  ResizeOrderRequest,
  SmtpConfigDto,
} from '../types/api';

export const adminService = {
  listAccounts(q?: string): Promise<AccountDto[]> {
    return apiGet<AccountDto[]>(API_ENDPOINTS.ADMIN.ACCOUNTS, {
      params: q && q.trim() ? { q: q.trim() } : undefined,
    });
  },

  createAccount(payload: {
    email: string;
    fullName: string;
    password: string;
    role: string;
  }): Promise<AccountDto> {
    return apiPost<AccountDto>(API_ENDPOINTS.ADMIN.ACCOUNTS, payload);
  },

  deleteAccount(id: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.ACCOUNTS}/${id}`);
  },

  listOrders(): Promise<OrderDto[]> {
    return apiGet<OrderDto[]>(API_ENDPOINTS.ADMIN.ORDERS);
  },

  listUserOrders(userId: number): Promise<OrderDto[]> {
    return apiGet<OrderDto[]>(`${API_ENDPOINTS.ADMIN.ORDERS}/user/${userId}`);
  },

  createOrder(payload: AdminCreateOrderRequest): Promise<OrderDto> {
    return apiPost<OrderDto>(API_ENDPOINTS.ADMIN.ORDERS, payload);
  },

  updateOrderStatus(orderId: number, status: string): Promise<OrderDto> {
    return apiPut<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/status`, {
      status,
    });
  },

  updateOrderTracking(
    orderId: number,
    payload: { shippingCode?: string; trackingUrl?: string }
  ): Promise<OrderDto> {
    return apiPut<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/tracking`, payload);
  },

  updateOrderCustomerInfo(
    orderId: number,
    payload: {
      recipientName: string;
      recipientPhone: string;
      recipientEmail?: string;
      shippingAddress: string;
      shippingCity?: string;
      updateUserProfile: boolean;
    }
  ): Promise<OrderDto> {
    return apiPut<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/customer-info`, payload);
  },

  syncOrderPayment(orderId: number): Promise<OrderDto> {
    return apiPost<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/payment/sync`);
  },

  markOrderPaid(
    orderId: number,
    payload: {
      paymentProofImageUrl?: string;
      paymentProofPublicId?: string;
      paymentProofImageUrls: string[];
    }
  ): Promise<OrderDto> {
    return apiPost<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/payment/mark-paid`, payload);
  },

  deleteOrder(orderId: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}`);
  },

  resizeOrder(orderId: number, payload: ResizeOrderRequest): Promise<OrderDto> {
    return apiPut<OrderDto>(`${API_ENDPOINTS.ADMIN.ORDERS}/${orderId}/resize`, payload);
  },

  listInventory(): Promise<ProductInventoryDto[]> {
    return apiGet<ProductInventoryDto[]>(API_ENDPOINTS.ADMIN.INVENTORY);
  },

  updateInventory(
    items: Array<{ productId: number; size: string; stockQuantity: number }>
  ): Promise<ProductInventoryDto[]> {
    return apiPut<ProductInventoryDto[]>(API_ENDPOINTS.ADMIN.INVENTORY, { items });
  },

  listPlatforms(): Promise<OrderPlatformDto[]> {
    return apiGet<OrderPlatformDto[]>(API_ENDPOINTS.ADMIN.PLATFORMS);
  },

  createPlatform(payload: {
    code: string;
    name: string;
    active?: boolean;
    sortOrder?: number;
  }): Promise<OrderPlatformDto> {
    return apiPost<OrderPlatformDto>(API_ENDPOINTS.ADMIN.PLATFORMS, payload);
  },

  updatePlatform(
    id: number,
    payload: { code: string; name: string; active?: boolean; sortOrder?: number }
  ): Promise<OrderPlatformDto> {
    return apiPut<OrderPlatformDto>(`${API_ENDPOINTS.ADMIN.PLATFORMS}/${id}`, payload);
  },

  deletePlatform(id: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.PLATFORMS}/${id}`);
  },

  listAuditLogs(): Promise<AuditLogDto[]> {
    return apiGet<AuditLogDto[]>(API_ENDPOINTS.ADMIN.AUDIT_LOGS);
  },

  getSmtpConfig(): Promise<SmtpConfigDto | null> {
    return apiGet<SmtpConfigDto | null>(API_ENDPOINTS.ADMIN.SMTP);
  },

  updateSmtpConfig(payload: {
    host: string;
    port: number;
    username: string;
    password?: string;
    fromEmail: string;
    fromName: string;
    useTls: boolean;
    useSsl: boolean;
    enabled: boolean;
  }): Promise<SmtpConfigDto> {
    return apiPut<SmtpConfigDto>(API_ENDPOINTS.ADMIN.SMTP, payload);
  },

  sendTestEmail(toEmail: string): Promise<void> {
    return apiPost<void>(`${API_ENDPOINTS.ADMIN.SMTP}/test`, { toEmail });
  },

  getCloudinaryConfig(): Promise<CloudinaryConfigDto | null> {
    return apiGet<CloudinaryConfigDto | null>(API_ENDPOINTS.ADMIN.CLOUDINARY);
  },

  updateCloudinaryConfig(payload: {
    cloudName: string;
    apiKey: string;
    apiSecret?: string;
    folderPrefix: string;
    enabled: boolean;
  }): Promise<CloudinaryConfigDto> {
    return apiPut<CloudinaryConfigDto>(API_ENDPOINTS.ADMIN.CLOUDINARY, payload);
  },

  async uploadImage(
    file: File,
    folder = 'general',
    oldPublicId?: string
  ): Promise<CloudinaryUploadResult> {
    const preparedFile = await compressImageIfNeeded(file);
    const formData = new FormData();
    formData.append('file', preparedFile);
    return apiPost<CloudinaryUploadResult>(API_ENDPOINTS.ADMIN.MEDIA_UPLOAD, formData, {
      params: { folder, oldPublicId },
      timeout: UPLOAD_TIMEOUT_MS,
    });
  },
};
