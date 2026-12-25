export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'STAFF' | 'USER' | string;
  roles?: string[];
  authProvider?: 'LOCAL' | 'GOOGLE' | string;
  avatarUrl?: string;
  phone?: string;
  defaultAddress?: string;
  defaultCity?: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phone?: string;
  defaultAddress?: string;
  defaultCity?: string;
}

export interface OrderItemDto {
  id: number;
  productSlug: string;
  productName: string;
  size: string;
  originalSize?: string | null;
  colorName?: string;
  unitPriceVnd: number;
  quantity: number;
  imageUrl?: string;
}

export interface OrderDto {
  id: number;
  orderCode: string;
  userId?: number | null;
  userEmail?: string | null;
  status: string;
  orderSource: string;
  paymentMethod: string;
  paymentStatus?: string;
  payosOrderCode?: number | null;
  payosCheckoutUrl?: string | null;
  payosQrCode?: string | null;
  payosAccountName?: string | null;
  payosAccountNumber?: string | null;
  payosBankBin?: string | null;
  payosExpiredAt?: string | null;
  paidAt?: string | null;
  paymentProofImageUrl?: string | null;
  paymentProofPublicId?: string | null;
  paymentProofImageUrls?: string[] | null;
  totalVnd: number;
  voucherCode?: string | null;
  discountVnd?: number;
  hasPreOrder?: boolean;
  estimatedDeliveryText?: string | null;
  recipientName: string;
  recipientPhone: string;
  recipientEmail?: string | null;
  publicAccessToken?: string | null;
  shippingAddress: string;
  shippingCity?: string;
  note?: string;
  shippingCode?: string | null;
  trackingUrl?: string | null;
  resized?: boolean;
  resizedAt?: string | null;
  resizeNote?: string | null;
  items: OrderItemDto[];
  createdAt: string;
}

export interface ResizeOrderRequest {
  items: Array<{
    orderItemId: number;
    newSize: string;
  }>;
  resizeNote?: string;
}

export interface SizeInventoryDto {
  size: string;
  stockQuantity: number;
  activeOrderedQuantity: number;
  deliveredQuantity: number;
}

export interface ProductInventoryDto {
  productId: number;
  slug: string;
  sku: string;
  name: string;
  categoryCode: string;
  colorName: string;
  imageUrl?: string;
  active: boolean;
  outOfStock: boolean;
  totalStock: number;
  totalActiveOrdered: number;
  totalDelivered: number;
  sizes: SizeInventoryDto[];
}

export interface CreateOrderRequest {
  recipientName: string;
  recipientPhone: string;
  recipientEmail?: string;
  shippingAddress: string;
  shippingCity?: string;
  countryId?: string;
  provinceCode?: string;
  districtCode?: string;
  wardCode?: string;
  shippingMethod?: string;
  shippingFeeVnd?: number;
  paymentMethod?: string;
  voucherCode?: string;
  note?: string;
  items: {
    productSlug: string;
    productName: string;
    size: string;
    colorName?: string;
    unitPriceVnd: number;
    quantity: number;
    imageUrl?: string;
  }[];
}

export interface AdminCreateOrderRequest extends CreateOrderRequest {
  userId?: number | null;
  orderSource: string;
  status?: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: AuthUser;
}

export interface CmsHeroDto {
  id: number;
  headline: string;
  subheadline: string;
  badgeText?: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  imageUrl: string;
  imagePublicId?: string;
  active: boolean;
  updatedAt: string;
}

export interface CmsSectionDto {
  id: number;
  sectionKey: string;
  title: string;
  subtitle?: string;
  content?: string;
  imageUrl?: string;
  imagePublicId?: string;
  sortOrder: number;
  active: boolean;
  updatedAt: string;
}

export interface CmsReviewDto {
  id: number;
  authorName: string;
  authorLocation?: string;
  rating: number;
  comment: string;
  featured: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface HomepageAggregateDto {
  hero: CmsHeroDto | null;
  sections: CmsSectionDto[];
  reviews: CmsReviewDto[];
  settings: Record<string, string>;
}

export interface CategoryDto {
  id: number;
  code: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  imagePublicId?: string;
  sortOrder: number;
  active: boolean;
}

export interface DropLookbookItemDto {
  imageUrl: string;
  productSlugs: string[];
  layout?: 'FULL' | 'HALF';
}

export interface DropCollectionDto {
  id: number;
  code: string;
  name: string;
  subtitle?: string | null;
  description?: string | null;
  newArrival: boolean;
  active: boolean;
  sortOrder: number;
  lookbookImages?: DropLookbookItemDto[];
}

export interface ProductCardResponse {
  id: number;
  slug: string;
  sku: string;
  name: string;
  nameVi?: string;
  priceVnd: number;
  categoryCode: string;
  setSlot: 'TOP' | 'BOTTOM' | 'NONE' | string;
  colorName: string;
  colorHex: string;
  sizes: string[];
  imageUrl: string;
  secondaryImageUrl?: string;
  badgeText?: string;
  outOfStock: boolean;
  preOrder?: boolean;
  preOrderDays?: number | null;
  sortOrder: number;
  dropCode?: string | null;
}

export interface ProductDetailResponse extends ProductCardResponse {
  galleryImages?: string[];
  glbModelSlot?: string;
  description?: string;
  gsm?: string;
  fabric?: string;
  fit?: string;
  origin?: string;
  coordinates?: string;
  active: boolean;
}

export interface ProductDto {
  id: number;
  slug: string;
  sku: string;
  name: string;
  nameVi?: string;
  priceVnd: number;
  categoryCode: string;
  setSlot: 'TOP' | 'BOTTOM' | 'NONE' | string;
  colorName: string;
  colorHex: string;
  sizes: string[];
  imageUrl: string;
  imagePublicId?: string;
  secondaryImageUrl?: string;
  secondaryImagePublicId?: string;
  galleryImages?: string[];
  glbModelSlot?: string;
  description?: string;
  gsm?: string;
  fabric?: string;
  fit?: string;
  origin?: string;
  coordinates?: string;
  badgeText?: string;
  active: boolean;
  outOfStock?: boolean;
  preOrder?: boolean;
  preOrderDays?: number | null;
  sortOrder: number;
  dropCode?: string | null;
}

export interface VoucherDto {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  discountType: 'FIXED' | 'PERCENT' | string;
  discountValue: number;
  maxDiscountVnd?: number | null;
  minOrderVnd: number;
  requiredCategories: string[];
  isPublic: boolean;
  active: boolean;
  usageLimit?: number | null;
  usedCount: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface SaveVoucherRequest {
  code: string;
  title: string;
  description?: string | null;
  discountType: 'FIXED' | 'PERCENT';
  discountValue: number;
  maxDiscountVnd?: number | null;
  minOrderVnd: number;
  requiredCategories: string[];
  isPublic: boolean;
  active: boolean;
  usageLimit?: number | null;
  startsAt?: string | null;
  expiresAt?: string | null;
}

export interface VoucherCheckRequest {
  code: string;
  items: {
    productSlug?: string;
    categoryCode?: string;
    unitPriceVnd: number;
    quantity: number;
  }[];
}

export interface VoucherCheckResponse {
  valid: boolean;
  code: string;
  title?: string | null;
  discountVnd: number;
  message: string;
  missingCategories: string[];
}

export interface AccountDto {
  id: number;
  email: string;
  fullName: string;
  phone?: string;
  defaultAddress?: string;
  defaultCity?: string;
  role: string;
  roles?: string[];
  authProvider?: string;
  avatarUrl?: string;
  active: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AuditLogDto {
  id: number;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export interface OrderPlatformDto {
  id: number;
  code: string;
  name: string;
  isDefault: boolean;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SmtpConfigDto {
  id: number;
  host: string;
  port: number;
  username: string;
  hasPassword: boolean;
  fromEmail: string;
  fromName: string;
  useTls: boolean;
  useSsl: boolean;
  enabled: boolean;
  updatedAt: string;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
}

export interface CloudinaryConfigDto {
  id?: number;
  cloudName: string;
  apiKey: string;
  hasApiSecret: boolean;
  folderPrefix: string;
  enabled: boolean;
  source: 'DATABASE' | 'ENV' | 'UNCONFIGURED' | string;
  updatedAt?: string;
}

export interface DatabaseStatusDto {
  databaseProduct: string;
  databaseVersion: string;
  healthy: boolean;
  tableCounts: Record<string, number>;
}

export interface SqlPreviewDto {
  totalLines: number;
  statementCount: number;
  containsDropOrTruncate: boolean;
  sampleLines: string[];
}

export interface LocationSuggestionDto {
  address: string;
  streetLine: string;
  adminLabel: string;
  countryId: string;
  provinceId: string | null;
  districtId: string | null;
  wardId: string | null;
}
