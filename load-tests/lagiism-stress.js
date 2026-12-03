import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const ENABLE_CHECKOUT = (__ENV.ENABLE_CHECKOUT || 'false').toLowerCase() === 'true';
const DEFAULT_SLUG = __ENV.PRODUCT_SLUG || 'coastal-raw-seam-ls';

const catalogTrend = new Trend('lagiism_catalog_duration', true);
const pdpTrend = new Trend('lagiism_pdp_duration', true);
const checkoutTrend = new Trend('lagiism_checkout_duration', true);

export const options = {
  stages: [
    { duration: '30s', target: 15 },  // Normal browsing
    { duration: '30s', target: 40 },  // Instagram ad burst
    { duration: '30s', target: 80 },  // Heavy drop spike
    { duration: '30s', target: 150 }, // Stress zone
    { duration: '30s', target: 250 }, // Breaking point ceiling
    { duration: '15s', target: 0 },   // Graceful ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],     // Error rate must remain below 1%
    http_req_duration: ['p(95)<800'],   // 95% of API calls under 800ms
  },
};

function randomThinkTime() {
  return 1 + Math.random(); // 1.0s – 2.0s realistic shopper think time
}

function parseJsonSafe(res) {
  try {
    return res.json();
  } catch {
    return null;
  }
}

export default function () {
  const baseHeaders = {
    Accept: 'application/json',
    'X-Load-Test': 'true',
  };

  // 1. Browse Catalog (GET /api/public/catalog/products)
  const catalogRes = http.get(`${BASE_URL}/api/public/catalog/products`, {
    headers: baseHeaders,
    tags: { endpoint: 'catalog_list' },
  });
  catalogTrend.add(catalogRes.timings.duration);

  const catalogBody = parseJsonSafe(catalogRes);
  const products = Array.isArray(catalogBody?.data) ? catalogBody.data : [];

  check(catalogRes, {
    'catalog: status is 200': (r) => r.status === 200,
    'catalog: non-empty JSON envelope': () =>
      catalogBody !== null && catalogBody.success === true && products.length > 0,
  });

  sleep(randomThinkTime());

  // Pick a real active product from catalog (or fallback to DEFAULT_SLUG)
  const targetProduct =
    products.find((p) => (p.slug || '').toLowerCase() === DEFAULT_SLUG.toLowerCase()) ||
    products.find((p) => !p.outOfStock) ||
    products[0];
  const targetSlug = targetProduct?.slug || DEFAULT_SLUG;

  // 2. View Product Detail Page (GET /api/public/catalog/products/{slug})
  const pdpRes = http.get(
    `${BASE_URL}/api/public/catalog/products/${encodeURIComponent(targetSlug)}`,
    {
      headers: baseHeaders,
      tags: { endpoint: 'product_detail' },
    }
  );
  pdpTrend.add(pdpRes.timings.duration);

  const pdpBody = parseJsonSafe(pdpRes);
  check(pdpRes, {
    'pdp: status is 200': (r) => r.status === 200,
    'pdp: non-empty product data': () =>
      pdpBody !== null && pdpBody.success === true && Boolean(pdpBody.data?.slug),
  });

  sleep(randomThinkTime());

  // 3. Optional Checkout Write Test (POST /api/public/orders)
  if (ENABLE_CHECKOUT && targetProduct && !targetProduct.outOfStock) {
    const payload = JSON.stringify({
      recipientName: `Load Test User VU${__VU}`,
      recipientPhone: '0901234567',
      recipientEmail: `loadtest-vu${__VU}@example.com`,
      shippingAddress: '86 Thong Nhat',
      shippingCity: 'Phường Phước Hội, Tỉnh Lâm Đồng',
      countryId: 'VN',
      provinceCode: '68',
      wardCode: '23231',
      shippingMethod: 'NATIONWIDE_STANDARD',
      shippingFeeVnd: 35000,
      paymentMethod: 'BANK',
      note: '[LOAD_TEST] k6 stress test order — safe to delete',
      items: [
        {
          productSlug: targetProduct.slug,
          productName: targetProduct.name,
          size: 'L',
          colorName: targetProduct.colorName || 'WASHED CHARCOAL',
          unitPriceVnd: targetProduct.priceVnd || 520000,
          quantity: 1,
          imageUrl: targetProduct.imageUrl || '',
        },
      ],
    });

    const orderRes = http.post(`${BASE_URL}/api/public/orders`, payload, {
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json',
      },
      tags: { endpoint: 'guest_checkout' },
    });
    checkoutTrend.add(orderRes.timings.duration);

    const orderBody = parseJsonSafe(orderRes);
    check(orderRes, {
      'checkout: status is 200 or 201': (r) => r.status === 200 || r.status === 201,
      'checkout: orderCode returned': () =>
        orderBody !== null &&
        orderBody.success === true &&
        Boolean(orderBody.data?.orderCode),
    });

    sleep(1);
  }
}
