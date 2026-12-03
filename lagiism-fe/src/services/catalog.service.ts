import { API_ENDPOINTS } from '../constants/api';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../lib/api-client';
import {
  CategoryDto,
  DropCollectionDto,
  ProductCardResponse,
  ProductDetailResponse,
  ProductDto,
} from '../types/api';

export const catalogService = {
  listPublicProducts(category?: string, drop?: string): Promise<ProductCardResponse[]> {
    const params: Record<string, string> = {};
    if (category && category !== 'ALL') params.category = category;
    if (drop && drop !== 'ALL') params.drop = drop;
    return apiGet<ProductCardResponse[]>(API_ENDPOINTS.PUBLIC.PRODUCTS, {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
  },

  listPublicNewArrivalProducts(): Promise<ProductCardResponse[]> {
    return apiGet<ProductCardResponse[]>(`${API_ENDPOINTS.PUBLIC.PRODUCTS}/new-arrivals`);
  },

  getPublicProductBySlug(slug: string): Promise<ProductDetailResponse> {
    return apiGet<ProductDetailResponse>(
      `${API_ENDPOINTS.PUBLIC.PRODUCTS}/${encodeURIComponent(slug)}`
    );
  },

  listPublicCategories(): Promise<CategoryDto[]> {
    return apiGet<CategoryDto[]>(API_ENDPOINTS.PUBLIC.CATEGORIES);
  },

  listPublicDrops(): Promise<DropCollectionDto[]> {
    return apiGet<DropCollectionDto[]>(API_ENDPOINTS.PUBLIC.DROPS);
  },

  listPublicNewArrivals(): Promise<DropCollectionDto[]> {
    return apiGet<DropCollectionDto[]>(API_ENDPOINTS.PUBLIC.NEW_ARRIVALS);
  },

  listAdminProducts(): Promise<ProductDto[]> {
    return apiGet<ProductDto[]>(API_ENDPOINTS.ADMIN.PRODUCTS);
  },

  createProduct(payload: Omit<ProductDto, 'id'>): Promise<ProductDto> {
    return apiPost<ProductDto>(API_ENDPOINTS.ADMIN.PRODUCTS, payload);
  },

  updateProduct(id: number, payload: Omit<ProductDto, 'id'>): Promise<ProductDto> {
    return apiPut<ProductDto>(`${API_ENDPOINTS.ADMIN.PRODUCTS}/${id}`, payload);
  },

  deleteProduct(id: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.PRODUCTS}/${id}`);
  },

  listAdminCategories(): Promise<CategoryDto[]> {
    return apiGet<CategoryDto[]>(API_ENDPOINTS.ADMIN.CATEGORIES);
  },

  createCategory(payload: Omit<CategoryDto, 'id'>): Promise<CategoryDto> {
    return apiPost<CategoryDto>(API_ENDPOINTS.ADMIN.CATEGORIES, payload);
  },

  updateCategory(id: number, payload: Omit<CategoryDto, 'id'>): Promise<CategoryDto> {
    return apiPut<CategoryDto>(`${API_ENDPOINTS.ADMIN.CATEGORIES}/${id}`, payload);
  },

  deleteCategory(id: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.CATEGORIES}/${id}`);
  },

  listAdminDrops(): Promise<DropCollectionDto[]> {
    return apiGet<DropCollectionDto[]>(API_ENDPOINTS.ADMIN.DROPS);
  },

  createDrop(payload: Omit<DropCollectionDto, 'id'>): Promise<DropCollectionDto> {
    return apiPost<DropCollectionDto>(API_ENDPOINTS.ADMIN.DROPS, payload);
  },

  updateDrop(id: number, payload: Omit<DropCollectionDto, 'id'>): Promise<DropCollectionDto> {
    return apiPut<DropCollectionDto>(`${API_ENDPOINTS.ADMIN.DROPS}/${id}`, payload);
  },

  setDropNewArrival(id: number, value: boolean): Promise<DropCollectionDto> {
    return apiPatch<DropCollectionDto>(`${API_ENDPOINTS.ADMIN.DROPS}/${id}/new-arrival`, null, {
      params: { value },
    });
  },

  deleteDrop(id: number): Promise<void> {
    return apiDelete(`${API_ENDPOINTS.ADMIN.DROPS}/${id}`);
  },
};
