import { Product, SizeOption } from '../types/store';
import { parseSocialLinks } from './socialLinks';
import { formatVND } from './storeLogic';

export const CHECKOUT_ENABLED_SETTING_KEY = 'checkout_enabled';

const DEFAULT_INSTAGRAM_HANDLE = 'lagiism';

export function isCheckoutEnabled(settings?: Record<string, string> | null): boolean {
  const raw = settings?.[CHECKOUT_ENABLED_SETTING_KEY];
  if (raw === undefined || raw === null || raw === '') return true;
  return raw.trim().toLowerCase() !== 'false';
}

export function extractInstagramHandle(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('instagram.com') && !host.includes('ig.me')) {
      return null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (host.includes('ig.me') && parts[0] === 'm' && parts[1]) {
      return parts[1].replace(/^@/, '');
    }
    if (parts[0] && !['p', 'reel', 'reels', 'stories', 'explore', 'direct'].includes(parts[0].toLowerCase())) {
      return parts[0].replace(/^@/, '');
    }
  } catch {
    // Ignore invalid URL
  }
  return null;
}

export function resolveInstagramDmUrl(settings?: Record<string, string> | null): string {
  const links = parseSocialLinks(settings);
  const igLink = links.find(
    (l) =>
      l.label.toLowerCase().includes('instagram') ||
      l.url.toLowerCase().includes('instagram.com') ||
      l.url.toLowerCase().includes('ig.me')
  );
  if (igLink) {
    const handle = extractInstagramHandle(igLink.url);
    if (handle) {
      return `https://ig.me/m/${encodeURIComponent(handle)}`;
    }
    return igLink.url;
  }
  return `https://ig.me/m/${DEFAULT_INSTAGRAM_HANDLE}`;
}

export function formatProductInstagramMessage(product: Product, size: SizeOption): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://lagiism.com';
  const productUrl = `${origin}/product/${encodeURIComponent(product.id)}`;
  const skuSuffix = product.specs?.sku ? ` (${product.specs.sku})` : '';

  return [
    'Xin chào LAGIISM, mình muốn đặt sản phẩm:',
    `- Sản phẩm: ${product.name}${skuSuffix}`,
    `- Size: ${size}`,
    `- Giá: ${formatVND(product.priceVnd)}`,
    `- Link: ${productUrl}`,
  ].join('\n');
}

export function formatSetInstagramMessage(payload: {
  topProduct?: Product;
  bottomProduct?: Product;
  topSize: SizeOption;
  bottomSize: SizeOption;
}): string {
  const lines = ['Xin chào LAGIISM, mình muốn đặt set sản phẩm:'];
  let total = 0;

  if (payload.topProduct) {
    const p = payload.topProduct;
    total += p.priceVnd;
    lines.push(`- TOP: ${p.name} (${p.specs?.sku || p.id}) | Size: ${payload.topSize} | ${formatVND(p.priceVnd)}`);
  }
  if (payload.bottomProduct) {
    const p = payload.bottomProduct;
    total += p.priceVnd;
    lines.push(`- BOTTOM: ${p.name} (${p.specs?.sku || p.id}) | Size: ${payload.bottomSize} | ${formatVND(p.priceVnd)}`);
  }
  lines.push(`- Tổng tạm tính: ${formatVND(total)}`);
  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted / in-app browsers
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
}
