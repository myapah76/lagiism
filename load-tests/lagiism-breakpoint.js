import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const ENABLE_CHECKOUT = (__ENV.ENABLE_CHECKOUT || 'false').toLowerCase() === 'true';
const DEFAULT_SLUG = __ENV.PRODUCT_SLUG || 'coastal-raw-seam-ls';

export const options = {
  scenarios: {
    breakpoint_ramp: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '3m', target: 500 }, // Continuous linear ramp (~2.7 new VUs/sec) until crash
      ],
      gracefulRampDown: '0s',
    },
  },
  thresholds: {
    http_req_failed: [
      {
        threshold: 'rate<0.05', // Abort immediately if >5% requests fail or time out
        abortOnFail: true,
        delayAbortEval: '15s',
      },
    ],
    http_req_duration: [
      {
        threshold: 'p(95)<2000', // Abort immediately if p95 exceeds 2000ms
        abortOnFail: true,
        delayAbortEval: '15s',
      },
    ],
  },
};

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

  // 1. Browse Catalog
  const catalogRes = http.get(`${BASE_URL}/api/public/catalog/products`, {
    headers: baseHeaders,
    tags: { endpoint: 'catalog_list' },
  });

  const catalogBody = parseJsonSafe(catalogRes);
  const products = Array.isArray(catalogBody?.data) ? catalogBody.data : [];

  check(catalogRes, {
    'catalog: status 200': (r) => r.status === 200,
    'catalog: valid payload': () => catalogBody?.success === true && products.length > 0,
  });

  sleep(1);

  // 2. View Product Detail Page
  const targetProduct =
    products.find((p) => (p.slug || '').toLowerCase() === DEFAULT_SLUG.toLowerCase()) ||
    products.find((p) => !p.outOfStock) ||
    products[0];
  const targetSlug = targetProduct?.slug || DEFAULT_SLUG;

  const pdpRes = http.get(
    `${BASE_URL}/api/public/catalog/products/${encodeURIComponent(targetSlug)}`,
    {
      headers: baseHeaders,
      tags: { endpoint: 'product_detail' },
    }
  );
  const pdpBody = parseJsonSafe(pdpRes);

  check(pdpRes, {
    'pdp: status 200': (r) => r.status === 200,
    'pdp: valid payload': () => pdpBody?.success === true && Boolean(pdpBody?.data?.slug),
  });

  sleep(1);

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
      note: '[LOAD_TEST] k6 breakpoint test order — safe to delete',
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
    const orderBody = parseJsonSafe(orderRes);

    check(orderRes, {
      'checkout: status 200/201': (r) => r.status === 200 || r.status === 201,
      'checkout: orderCode returned': () =>
        orderBody?.success === true && Boolean(orderBody?.data?.orderCode),
    });

    sleep(1);
  }
}

export function handleSummary(data) {
  const vusMax = Math.round(data.metrics?.vus_max?.values?.max ?? 0);
  const rps = Number(data.metrics?.http_reqs?.values?.rate ?? 0);
  const p95Ms = Number(data.metrics?.http_req_duration?.values?.['p(95)'] ?? 0);
  const failRatePct = Number(data.metrics?.http_req_failed?.values?.rate ?? 0) * 100;
  const safeLimit = Math.floor(vusMax * 0.7);

  const aborted =
    failRatePct >= 5 || p95Ms >= 2000;

  let verdict;
  if (safeLimit >= 120 && !aborted) {
    verdict =
      'PASS — Plan 2-2-30 (2 GB RAM) handles heavy drop spikes comfortably.';
  } else if (safeLimit >= 70) {
    verdict =
      'BORDERLINE — Plan 2-2-30 (2 GB RAM) is fine for normal drops; upgrade to Plan 4-4-40 (4 GB RAM) before large Instagram ad bursts.';
  } else {
    verdict =
      'UPGRADE RECOMMENDED — Safe limit is below 70 concurrent shoppers. Upgrade to Plan 4-4-40 (4 GB RAM) for launch-day stability.';
  }

  const line = '======================================================================';
  const report = [
    '',
    line,
    '  LAGIISM BACKEND — K6 BREAKPOINT CAPACITY REPORT',
    line,
    `  Target Base URL               : ${BASE_URL}`,
    `  Checkout Writes Enabled       : ${ENABLE_CHECKOUT ? 'YES (POST /api/public/orders)' : 'NO (Read-only)'}`,
    `  Status                        : ${aborted ? 'AUTO-ABORTED AT BREAKING POINT' : 'COMPLETED FULL RAMP (NO CRASH)'}`,
    '----------------------------------------------------------------------',
    `  Exact Crash / Peak VUs        : ${vusMax} concurrent users`,
    `  Peak Throughput (RPS)         : ${rps.toFixed(2)} req/s`,
    `  95th Percentile Latency p(95) : ${p95Ms.toFixed(1)} ms`,
    `  Failure Rate                  : ${failRatePct.toFixed(2)} %`,
    `  Recommended Safe Limit (70%)  : ${safeLimit} concurrent users`,
    '----------------------------------------------------------------------',
    `  XVPS Tier Verdict             : ${verdict}`,
    line,
    '',
  ].join('\n');

  return {
    stdout: report,
  };
}
