import { BRAND_INFO } from '../data/catalog';
import { ProductCardResponse, ProductDetailResponse } from '../types/api';
import { Product, ProductCategory, SizeOption } from '../types/store';

export function mapProductCardToProduct(
  dto: ProductCardResponse | ProductDetailResponse
): Product {
  const validCategory = (dto.categoryCode || '').trim().toUpperCase() as ProductCategory;
  const validSlot = (
    ['TOP', 'BOTTOM', 'NONE'].includes(dto.setSlot) ? dto.setSlot : 'NONE'
  ) as 'TOP' | 'BOTTOM' | 'NONE';
  const validSizes = (dto.sizes && dto.sizes.length > 0 ? dto.sizes : ['1', '2', '3', '4'])
    .map((s) => s.trim())
    .filter((s): s is SizeOption => Boolean(s));
  const detail = dto as Partial<ProductDetailResponse>;

  return {
    id: dto.slug,
    name: dto.name,
    nameVi: dto.nameVi || dto.name,
    priceVnd: dto.priceVnd,
    category: validCategory,
    setSlot: validSlot,
    colorName: dto.colorName,
    colorHex: dto.colorHex,
    sizes: validSizes.length > 0 ? validSizes : ['1', '2', '3', '4'],
    image: dto.imageUrl,
    secondaryImage: dto.secondaryImageUrl || dto.imageUrl,
    galleryImages: detail.galleryImages || [],
    glbModelSlot: detail.glbModelSlot || '',
    description: detail.description || '',
    outOfStock: Boolean(dto.outOfStock),
    preOrder: Boolean(dto.preOrder),
    preOrderDays: dto.preOrderDays ?? null,
    dropCode: dto.dropCode ?? null,
    specs: {
      sku: dto.sku,
      gsm: detail.gsm || '',
      fabric: detail.fabric || '',
      fit: detail.fit || '',
      origin: detail.origin || '',
      coordinates: detail.coordinates || BRAND_INFO.coordinates,
    },
  };
}
