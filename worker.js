function isStorefrontHtmlRoute(pathname) {
  return (
    pathname === '/' ||
    pathname === '/shop' ||
    pathname.startsWith('/shop/') ||
    pathname === '/collections' ||
    pathname.startsWith('/collections/') ||
    pathname.startsWith('/product/') ||
    pathname === '/about'
  );
}

function sanitizeProduct(product) {
  if (!product || typeof product !== 'object') return product;
  const { imagePublicId, secondaryImagePublicId, ...clean } = product;
  return clean;
}

function sanitizeHomepage(homepage) {
  if (!homepage || typeof homepage !== 'object') return homepage;
  const cleanHero = homepage.hero
    ? (({ imagePublicId, ...rest }) => rest)(homepage.hero)
    : homepage.hero;
  const cleanSections = Array.isArray(homepage.sections)
    ? homepage.sections.map((s) =>
        s && typeof s === 'object' ? (({ imagePublicId, ...rest }) => rest)(s) : s
      )
    : homepage.sections;
  return { ...homepage, hero: cleanHero, sections: cleanSections };
}

function serializeForHtml(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function fetchJsonWithTimeout(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const envelope = await res.json();
    return envelope && envelope.success ? envelope.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function buildDynamicSitemap(siteOrigin, apiOrigin) {
  const staticUrls = [
    { loc: `${siteOrigin}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${siteOrigin}/shop`, changefreq: 'daily', priority: '0.9' },
    { loc: `${siteOrigin}/about`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteOrigin}/policies/terms`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${siteOrigin}/policies/returns`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${siteOrigin}/policies/payment`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${siteOrigin}/policies/shipping`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${siteOrigin}/policies/buying-guide`, changefreq: 'monthly', priority: '0.4' },
    { loc: `${siteOrigin}/policies/privacy`, changefreq: 'monthly', priority: '0.4' },
  ];

  const productUrls = [];
  if (apiOrigin) {
    const products = await fetchJsonWithTimeout(`${apiOrigin}/api/public/catalog/products`, 2500);
    if (Array.isArray(products)) {
      const seen = new Set();
      for (const p of products) {
        const slug = typeof p?.slug === 'string' ? p.slug.trim() : '';
        if (!slug || seen.has(slug)) continue;
        seen.add(slug);
        productUrls.push({
          loc: `${siteOrigin}/product/${encodeURIComponent(slug)}`,
          changefreq: 'weekly',
          priority: '0.8',
        });
      }
    }
  }

  const allUrls = [...staticUrls, ...productUrls];
  const entries = allUrls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const apiOrigin = (env.API_ORIGIN || '').trim().replace(/\/+$/, '');

    // Dynamic /sitemap.xml including all live catalog products
    if (url.pathname === '/sitemap.xml' && (request.method === 'GET' || request.method === 'HEAD')) {
      const siteOrigin = 'https://lagiism.com';
      const xml = await buildDynamicSitemap(siteOrigin, apiOrigin);
      return new Response(request.method === 'HEAD' ? null : xml, {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // Reverse-proxy /api/* and /actuator/* to backend origin
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/actuator/')
    ) {
      if (!apiOrigin) {
        return new Response(
          JSON.stringify({ success: false, message: 'API_ORIGIN is not configured' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }
      const targetUrl = `${apiOrigin}${url.pathname}${url.search}`;

      const headers = new Headers(request.headers);
      headers.set('X-Forwarded-Host', url.host);
      headers.set('X-Forwarded-Proto', url.protocol.replace(':', ''));

      const proxyRequest = new Request(targetUrl, {
        method: request.method,
        headers,
        body:
          request.method === 'GET' || request.method === 'HEAD'
            ? undefined
            : request.body,
        redirect: 'manual',
      });

      return fetch(proxyRequest);
    }

    // Edge pre-fetch & HTML injection for public storefront routes (eliminates client /api/public/* JSON calls)
    const accept = request.headers.get('Accept') || '';
    if (
      apiOrigin &&
      request.method === 'GET' &&
      accept.includes('text/html') &&
      isStorefrontHtmlRoute(url.pathname)
    ) {
      const [assetRes, homepageData, productsData] = await Promise.all([
        env.ASSETS.fetch(request),
        fetchJsonWithTimeout(`${apiOrigin}/api/public/homepage`),
        fetchJsonWithTimeout(`${apiOrigin}/api/public/catalog/products`),
      ]);

      const contentType = assetRes.headers.get('Content-Type') || '';
      if (!assetRes.ok || !contentType.includes('text/html')) {
        return assetRes;
      }

      const payload = {};
      if (homepageData) {
        payload.homepage = sanitizeHomepage(homepageData);
      }
      if (Array.isArray(productsData) && productsData.length > 0) {
        payload.products = productsData.map(sanitizeProduct);
      }

      if (Object.keys(payload).length === 0) {
        return assetRes;
      }

      const html = await assetRes.text();
      const scriptTag = `<script id="__LAGIISM_INITIAL_DATA__" type="application/json">${serializeForHtml(payload)}</script>`;
      const injectedHtml = html.includes('</head>')
        ? html.replace('</head>', `${scriptTag}</head>`)
        : `${scriptTag}${html}`;

      const headers = new Headers(assetRes.headers);
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      headers.delete('Content-Length');

      return new Response(injectedHtml, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
