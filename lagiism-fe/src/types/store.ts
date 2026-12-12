export type ProductCategory = string;

export type DropFilterCategory = 'ALL' | ProductCategory;

export type ShopAllCategory = 'ALL' | ProductCategory;

export type SizeOption = string;

export type ActiveView = 'HOME' | 'SHOP_ALL' | 'COLLECTIONS' | 'PRODUCT_DETAIL' | 'ABOUT' | 'PROFILE';

export type SetViewMode = '2D_STUDIO' | '3D_MODEL';

export type SetInclusionMode = 'BOTH' | 'TOP_ONLY' | 'BOTTOM_ONLY';

export interface ProductSpec {
  sku: string;
  gsm: string;
  fabric: string;
  fit: string;
  origin: string;
  coordinates: string;
}

export interface Product {
  id: string;
  name: string;
  nameVi: string;
  priceVnd: number;
  category: ProductCategory;
  setSlot: 'TOP' | 'BOTTOM' | 'NONE';
  colorName: string;
  colorHex: string;
  sizes: SizeOption[];
  image: string;
  secondaryImage: string;
  galleryImages?: string[];
  glbModelSlot: string;
  description: string;
  outOfStock?: boolean;
  preOrder?: boolean;
  preOrderDays?: number | null;
  dropCode?: string | null;
  specs: ProductSpec;
}

export interface CategoryStripItem {
  id: ProductCategory;
  title: string;
  subtitle: string;
  image: string;
}

export interface PresetSet {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  topId: string;
  bottomId: string;
  lookbookImage: string;
}

export interface BagItem {
  key: string;
  productId: string;
  name: string;
  priceVnd: number;
  size: SizeOption;
  colorName: string;
  colorHex: string;
  image: string;
  quantity: number;
  setTag?: string;
  categoryCode?: string;
  preOrder?: boolean;
  preOrderDays?: number | null;
}

export type CustomizeSlotCategory = 'top' | 'bottom';

export interface CustomizeArtifact {
  id: string;
  name: string;
  nameVi: string;
  category: CustomizeSlotCategory;
  subLabel: string;
  priceVnd: number;
  image: string;
  colorName: string;
  colorHex: string;
  glbModelSlot: string;
  tiltDeg: number;
  cornerTag?: {
    label: string;
    position: 'top-left' | 'top-right' | 'bottom-right';
    variant: 'muted' | 'dark' | 'acid';
  };
}

