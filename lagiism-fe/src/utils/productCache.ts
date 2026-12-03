import { catalogService } from '../services/catalog.service';
import { Product } from '../types/store';
import { mapProductCardToProduct } from './productMapper';

// Module-level caches for lightweight cards vs. full Product Detail payloads
const cardCache = new Map<string, Product>();
const detailCache = new Map<string, Product>();
const prefetchedSlugs = new Set<string>();
const inFlightDetailRequests = new Map<string, Promise<Product | null>>();
const preloadedImageUrls = new Set<string>();

function normalizeSlug(slug: string): string {
  return slug.trim().toLowerCase();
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

function preloadProductMedia(product: Product): void {
  preloadImageOnce(product.image);
  if (product.secondaryImage && product.secondaryImage !== product.image) {
    preloadImageOnce(product.secondaryImage);
  }
  if (Array.isArray(product.galleryImages)) {
    for (const url of product.galleryImages) {
      preloadImageOnce(url);
    }
  }
}

export function seedProductCache(products: Product[]): void {
  for (const product of products) {
    if (!product?.id) continue;
    const key = normalizeSlug(product.id);
    cardCache.set(key, product);
  }
}

export function cacheSingleProduct(product: Product): void {
  if (!product?.id) return;
  const key = normalizeSlug(product.id);
  cardCache.set(key, product);
}

export function getCachedProductDetail(slug: string): Product | undefined {
  if (!slug) return undefined;
  return detailCache.get(normalizeSlug(slug));
}

export function getCachedProduct(slug: string): Product | undefined {
  if (!slug) return undefined;
  const key = normalizeSlug(slug);
  return detailCache.get(key) || cardCache.get(key);
}

/**
 * Triggered on ProductCard hover (onMouseEnter) and mobile touch (onTouchStart).
 * Fetches full ProductDetailResponse once per slug, stores it in detailCache,
 * and preloads every URL in galleryImages + secondaryImageUrl.
 */
export function prefetchProductForNavigation(product: Product): Promise<Product | null> {
  if (!product?.id) return Promise.resolve(null);
  const key = normalizeSlug(product.id);

  if (!cardCache.has(key)) {
    cardCache.set(key, product);
  }

  // Immediately warm card images while detail JSON is in flight
  preloadImageOnce(product.image);
  if (product.secondaryImage && product.secondaryImage !== product.image) {
    preloadImageOnce(product.secondaryImage);
  }

  if (detailCache.has(key)) {
    return Promise.resolve(detailCache.get(key)!);
  }

  if (prefetchedSlugs.has(key)) {
    return inFlightDetailRequests.get(key) ?? Promise.resolve(detailCache.get(key) ?? null);
  }

  prefetchedSlugs.add(key);

  const req = catalogService
    .getPublicProductBySlug(product.id)
    .then((dto) => {
      const fullProduct = mapProductCardToProduct(dto);
      detailCache.set(key, fullProduct);
      cardCache.set(key, fullProduct);
      preloadProductMedia(fullProduct);
      return fullProduct;
    })
    .catch(() => {
      // Allow a future hover or PDP entry to retry if the prefetch failed
      prefetchedSlugs.delete(key);
      return null;
    })
    .finally(() => {
      inFlightDetailRequests.delete(key);
    });

  inFlightDetailRequests.set(key, req);
  return req;
}

/**
 * Used by the Product Detail Page (/product/:slug).
 * Returns immediately from detailCache with zero duplicate API call when prefetched;
 * joins an in-flight hover prefetch if click occurred mid-flight;
 * otherwise fetches from the API on direct URL entry.
 */
export function fetchProductDetail(slug: string): Promise<Product | null> {
  const key = normalizeSlug(slug);
  if (!key) return Promise.resolve(null);

  const cached = detailCache.get(key);
  if (cached) {
    return Promise.resolve(cached);
  }

  const existing = inFlightDetailRequests.get(key);
  if (existing) {
    return existing;
  }

  prefetchedSlugs.add(key);
  const req = catalogService
    .getPublicProductBySlug(slug)
    .then((dto) => {
      const fullProduct = mapProductCardToProduct(dto);
      detailCache.set(key, fullProduct);
      cardCache.set(key, fullProduct);
      preloadProductMedia(fullProduct);
      return fullProduct;
    })
    .catch(() => {
      prefetchedSlugs.delete(key);
      return null;
    })
    .finally(() => {
      inFlightDetailRequests.delete(key);
    });

  inFlightDetailRequests.set(key, req);
  return req;
}
