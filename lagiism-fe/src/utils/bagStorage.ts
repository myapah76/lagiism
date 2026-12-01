import { BagItem } from '../types/store';

const STORAGE_KEY = 'lagiism_bag_v1';
const COOKIE_KEY = 'lagiism_bag';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function isValidBagItem(item: unknown): item is BagItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.key === 'string' &&
    typeof candidate.productId === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.priceVnd === 'number' &&
    typeof candidate.quantity === 'number' &&
    candidate.quantity > 0
  );
}

function parseBagJson(raw: string | null): BagItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidBagItem);
  } catch {
    return [];
  }
}

function readBagCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${COOKIE_KEY}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(COOKIE_KEY.length + 1));
  } catch {
    return null;
  }
}

function writeBagCookie(serialized: string): void {
  if (typeof document === 'undefined') return;
  if (!serialized || serialized === '[]') {
    document.cookie = `${COOKIE_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
    return;
  }
  const encoded = encodeURIComponent(serialized);
  // Keep within browser ~4KB per-cookie limit
  if (encoded.length <= 3600) {
    document.cookie = `${COOKIE_KEY}=${encoded}; Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
  }
}

export function loadPersistedBag(): BagItem[] {
  if (typeof window !== 'undefined') {
    try {
      const fromStorage = parseBagJson(window.localStorage.getItem(STORAGE_KEY));
      if (fromStorage.length > 0) {
        return fromStorage;
      }
    } catch {
      // Ignore storage access errors (private mode / restricted env)
    }
  }
  return parseBagJson(readBagCookie());
}

export function savePersistedBag(items: BagItem[]): void {
  const serialized = JSON.stringify(items);
  if (typeof window !== 'undefined') {
    try {
      if (items.length === 0) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  writeBagCookie(serialized);
}
