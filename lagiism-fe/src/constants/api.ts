export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? 'https://api.lagiism.com/api'
    : 'http://localhost:8080/api');

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  (import.meta.env.PROD
    ? '886359131810-jg9oac4clakquslgi4gmh31p5nn52ctr.apps.googleusercontent.com'
    : '');

export const DEFAULT_TIMEOUT_MS = 30000;
export const UPLOAD_TIMEOUT_MS = 90000;

export const API_ENDPOINTS = {
  AUTH: {
    CSRF: '/auth/csrf',
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    GOOGLE: '/auth/google',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
    LOGOUT: '/auth/logout',
    CHANGE_PASSWORD: '/auth/change-password',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
  },
  PUBLIC: {
    HEALTH: '/public/health',
    HOMEPAGE: '/public/homepage',
    PRODUCTS: '/public/catalog/products',
    CATEGORIES: '/public/catalog/categories',
    DROPS: '/public/catalog/drops',
    NEW_ARRIVALS: '/public/catalog/new-arrivals',
    VOUCHERS: '/public/vouchers',
    VOUCHER_CHECK: '/public/vouchers/check',
    ORDERS: '/public/orders',
    PAYOS_SYNC: '/public/payments/payos',
    LOCATIONS_AUTOCOMPLETE: '/v1/locations/autocomplete',
  },
  USER: {
    PROFILE: '/user/profile',
    ORDERS: '/user/orders',
  },
  ADMIN: {
    CMS_HOMEPAGE: '/admin/cms/homepage',
    CMS_HERO: '/admin/cms/hero',
    CMS_SECTIONS: '/admin/cms/sections',
    CMS_REVIEWS: '/admin/cms/reviews',
    CMS_SETTINGS: '/admin/cms/settings',
    PRODUCTS: '/admin/catalog/products',
    CATEGORIES: '/admin/catalog/categories',
    DROPS: '/admin/catalog/drops',
    ACCOUNTS: '/admin/accounts',
    ORDERS: '/admin/orders',
    INVENTORY: '/admin/inventory',
    VOUCHERS: '/admin/vouchers',
    PLATFORMS: '/admin/platforms',
    AUDIT_LOGS: '/admin/audit-logs',
    SMTP: '/admin/smtp',
    CLOUDINARY: '/admin/cloudinary',
    MEDIA_UPLOAD: '/admin/media/upload',
    DB_STATUS: '/admin/database/status',
    DB_EXPORT: '/admin/database/export',
    DB_PREVIEW: '/admin/database/preview',
    DB_RESTORE: '/admin/database/restore',
  },
} as const;
