import { catalogService } from '../services/catalog.service';
import { ProductDto } from '../types/api';
import { Product } from '../types/store';

const STALE_TTL_MS = 60_000; // 60s stale-while-revalidate window

const productBySlugCache = new Map<string, Product>();
const lastRefreshedAt = new Map<string, number>();
const inFlightRequests = new Map<string, Promise<ProductDto | null>>();
const preloadedImageUrls = new Set<string>();

function normalizeSlug(slug: string): string {
  return slug.trim().toLowerCase();
}

export function seedProductCache(products: Product[]): void {
  const now = Date.now();
  for (const product of products) {
    if (!product?.id) continue;
    const key = normalizeSlug(product.id);
    productBySlugCache.set(key, product);
    if (!lastRefreshedAt.has(key)) {
      lastRefreshedAt.set(key, now);
    }
  }
}

export function cacheSingleProduct(product: Product): void {
  if (!product?.id) return;
  const key = normalizeSlug(product.id);
  productBySlugCache.set(key, product);
  lastRefreshedAt.set(key, Date.now());
}

export function getCachedProduct(slug: string): Product | undefined {
  if (!slug) return undefined;
  return productBySlugCache.get(normalizeSlug(slug));
}

export function preloadImageOnce(url?: string | null): void {
  if (typeof window === 'undefined' || !url) return;
  const trimmed = url.trim();
  if (!trimmed || preloadedImageUrls.has(trimmed)) return;
  preloadedImageUrls.add(trimmed);
  const img = new window.Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.src = trimmed;
}

export function prefetchProductForNavigation(product: Product): void {
  if (!product?.id) return;
  const key = normalizeSlug(product.id);
  if (!productBySlugCache.has(key)) {
    productBySlugCache.set(key, product);
  }
  preloadImageOnce(product.image);
  if (product.secondaryImage && product.secondaryImage !== product.image) {
    preloadImageOnce(product.secondaryImage);
  }
}

export function refreshProductInBackground(
  slug: string,
  force = false
): Promise<ProductDto | null> {
  const key = normalizeSlug(slug);
  if (!key) return Promise.resolve(null);

  const last = lastRefreshedAt.get(key) ?? 0;
  if (!force && Date.now() - last < STALE_TTL_MS) {
    return Promise.resolve(null);
  }

  const existing = inFlightRequests.get(key);
  if (existing) return existing;

  const req = catalogService
    .getPublicProductBySlug(slug)
    .then((dto) => {
      lastRefreshedAt.set(key, Date.now());
      return dto;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, req);
  return req;
}
