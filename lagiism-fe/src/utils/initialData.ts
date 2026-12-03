import { HomepageAggregateDto, ProductCardResponse, ProductDto } from '../types/api';

export interface InitialStorefrontData {
  homepage?: HomepageAggregateDto;
  products?: (ProductCardResponse | ProductDto)[];
}

let cachedInitialData: InitialStorefrontData | null | undefined;

export function readInitialStorefrontData(): InitialStorefrontData | null {
  if (cachedInitialData !== undefined) {
    return cachedInitialData;
  }
  if (typeof document === 'undefined') {
    cachedInitialData = null;
    return null;
  }
  const el = document.getElementById('__LAGIISM_INITIAL_DATA__');
  if (!el || !el.textContent) {
    cachedInitialData = null;
    return null;
  }
  try {
    const parsed = JSON.parse(el.textContent) as InitialStorefrontData;
    el.remove();
    cachedInitialData = parsed;
    return parsed;
  } catch {
    cachedInitialData = null;
    return null;
  }
}
