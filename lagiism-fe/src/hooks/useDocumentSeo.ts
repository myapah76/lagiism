import { useEffect } from 'react';

const SITE_ORIGIN = 'https://lagiism.com';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/favicon-192x192.png`;
const PRODUCT_LD_SCRIPT_ID = '__LAGIISM_PRODUCT_LD__';

export interface ProductSeoSchema {
  name: string;
  description: string;
  sku: string;
  image: string;
  priceVnd: number;
  inStock: boolean;
  url: string;
}

export interface DocumentSeoOptions {
  title: string;
  description: string;
  canonicalPath: string;
  imageUrl?: string;
  ogType?: 'website' | 'product';
  productSchema?: ProductSeoSchema | null;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useDocumentSeo({
  title,
  description,
  canonicalPath,
  imageUrl,
  ogType = 'website',
  productSchema = null,
}: DocumentSeoOptions) {
  useEffect(() => {
    const normalizedPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const canonicalUrl = `${SITE_ORIGIN}${normalizedPath === '/' ? '/' : normalizedPath}`;
    const resolvedImage =
      imageUrl && (imageUrl.startsWith('http://') || imageUrl.startsWith('https://'))
        ? imageUrl
        : imageUrl
          ? `${SITE_ORIGIN}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`
          : DEFAULT_IMAGE;

    document.title = title;
    upsertCanonical(canonicalUrl);
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:image', resolvedImage);

    const existingLd = document.getElementById(PRODUCT_LD_SCRIPT_ID);
    if (productSchema) {
      const ldJson = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: productSchema.name,
        description: productSchema.description,
        sku: productSchema.sku,
        image: [resolvedImage],
        brand: {
          '@type': 'Brand',
          name: 'LAGIISM',
        },
        offers: {
          '@type': 'Offer',
          url: productSchema.url,
          priceCurrency: 'VND',
          price: String(Math.max(0, Math.round(productSchema.priceVnd))),
          availability: productSchema.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
      };
      const scriptEl =
        existingLd ||
        (() => {
          const s = document.createElement('script');
          s.id = PRODUCT_LD_SCRIPT_ID;
          s.type = 'application/ld+json';
          document.head.appendChild(s);
          return s;
        })();
      scriptEl.textContent = JSON.stringify(ldJson);
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [title, description, canonicalPath, imageUrl, ogType, productSchema]);
}
