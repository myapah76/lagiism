import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

function serializeForHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function isStorefrontPath(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/shop' ||
    pathname.startsWith('/shop/') ||
    pathname.startsWith('/product/') ||
    pathname === '/about'
  );
}

async function fetchPublicData(url: string, timeoutMs = 1500): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {Accept: 'application/json'},
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const envelope = (await res.json()) as {success?: boolean; data?: unknown};
    return envelope && envelope.success ? envelope.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, path.resolve(import.meta.dirname, '..'), '');
  const apiBase = (env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/+$/, '');

  return {
    envDir: '..',
    plugins: [
      react(),
      tailwindcss(),
      // Dev-only mirror of Cloudflare worker.js edge pre-fetch:
      // injects public homepage & catalog data server-side into index.html
      // so storefront pages load without client-side /api/public/* JSON calls.
      {
        name: 'inject-initial-storefront-data',
        apply: 'serve',
        transformIndexHtml: {
          order: 'pre',
          async handler(html, ctx) {
            const reqPath = (ctx.originalUrl || '/').split('?')[0];
            if (!isStorefrontPath(reqPath)) {
              return html;
            }
            const [homepage, products] = await Promise.all([
              fetchPublicData(`${apiBase}/public/homepage`),
              fetchPublicData(`${apiBase}/public/catalog/products`),
            ]);
            const payload: Record<string, unknown> = {};
            if (homepage) payload.homepage = homepage;
            if (Array.isArray(products) && products.length > 0) {
              payload.products = products.map((p) => {
                if (!p || typeof p !== 'object') return p;
                const {imagePublicId: _a, secondaryImagePublicId: _b, ...clean} = p as Record<
                  string,
                  unknown
                >;
                return clean;
              });
            }
            if (Object.keys(payload).length === 0) {
              return html;
            }
            const scriptTag = `<script id="__LAGIISM_INITIAL_DATA__" type="application/json">${serializeForHtml(payload)}</script>`;
            return html.includes('</head>')
              ? html.replace('</head>', `${scriptTag}</head>`)
              : `${scriptTag}${html}`;
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
