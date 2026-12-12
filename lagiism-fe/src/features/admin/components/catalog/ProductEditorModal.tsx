import axios from 'axios';
import { AlertTriangle, Eye, EyeOff, ImagePlus, PackageCheck, PackageX, Trash2, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { catalogService } from '../../../../services/catalog.service';
import { CategoryDto, DropCollectionDto, ProductDto } from '../../../../types/api';
import { getSiblingVariants } from '../../../../utils/productVariants';

const EMPTY_PRODUCT: Omit<ProductDto, 'id'> = {
  slug: '',
  sku: '',
  name: '',
  nameVi: '',
  priceVnd: 450000,
  categoryCode: '',
  setSlot: 'NONE',
  colorName: '#2C2C2E',
  colorHex: '#2C2C2E',
  sizes: ['1', '2', '3', '4'],
  imageUrl: '',
  imagePublicId: '',
  secondaryImageUrl: '',
  secondaryImagePublicId: '',
  galleryImages: [],
  glbModelSlot: '',
  description: '',
  gsm: '280 GSM HEAVY JERSEY',
  fabric: '100% COTTON',
  fit: 'BOXY',
  origin: 'LA GI — TP.HCM, VN',
  coordinates: '10°39\'40"N 107°46\'22"E',
  badgeText: '',
  active: true,
  outOfStock: false,
  preOrder: false,
  preOrderDays: null,
  sortOrder: 0,
  dropCode: 'drop-01',
};

const AVAILABLE_SIZES = ['0', '1', '2', '3', '4', 'OS'] as const;

interface ProductEditorModalProps {
  isOpen: boolean;
  initialProduct: ProductDto | null;
  products: ProductDto[];
  categories: CategoryDto[];
  drops?: DropCollectionDto[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function ProductEditorModal({
  isOpen,
  initialProduct,
  products,
  categories,
  drops = [],
  onClose,
  onSaved,
}: ProductEditorModalProps) {
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [productForm, setProductForm] = useState<Omit<ProductDto, 'id'>>(EMPTY_PRODUCT);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<'front' | 'back' | 'gallery' | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<'front' | 'back' | 'gallery' | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingStatusAction, setPendingStatusAction] = useState<
    null | { kind: 'active' | 'outOfStock'; nextValue: boolean }
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const uploading = uploadingSlot !== null;

  const resolveCategoryCode = (code?: string) => {
    const trimmed = (code || '').trim();
    if (categories.length === 0) return trimmed;
    const match = categories.find((c) => c.code.toUpperCase() === trimmed.toUpperCase());
    return match ? match.code : categories[0].code;
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setNotice(null);
    setPendingStatusAction(null);
    if (initialProduct) {
      const { id, ...rest } = initialProduct;
      setEditingProductId(id);
      setSlugManuallyEdited(true);
      setProductForm({
        ...rest,
        categoryCode: resolveCategoryCode(rest.categoryCode),
        outOfStock: Boolean(rest.outOfStock),
        preOrder: Boolean(rest.preOrder),
        preOrderDays: rest.preOrderDays ?? null,
        galleryImages: rest.galleryImages || [],
      });
    } else {
      setEditingProductId(null);
      setSlugManuallyEdited(false);
      setProductForm({
        ...EMPTY_PRODUCT,
        categoryCode: categories[0]?.code || '',
        dropCode: drops[0]?.code || '',
      });
    }
  }, [isOpen, initialProduct, categories, drops]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const siblingColorways = useMemo(
    () =>
      getSiblingVariants(
        { sku: productForm.sku, name: productForm.name },
        products,
        (p) => p.sku,
        (p) => p.name
      ),
    [products, productForm.sku, productForm.name]
  );

  if (!isOpen) return null;

  const suggestUniqueSlug = (rawName: string): string => {
    const base = rawName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!base) return '';
    const taken = new Set(
      products
        .filter((p) => p.id !== editingProductId)
        .map((p) => p.slug.trim().toLowerCase())
    );
    if (!taken.has(base)) return base;
    let suffix = 2;
    while (taken.has(`${base}-${suffix}`)) {
      suffix += 1;
    }
    return `${base}-${suffix}`;
  };

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const startNewColorwayFromForm = () => {
    setEditingProductId(null);
    setSlugManuallyEdited(true);
    setError(null);
    setNotice(null);

    const takenSlugs = new Set(products.map((p) => p.slug.trim().toLowerCase()));
    const takenSkus = new Set(products.map((p) => p.sku.trim().toUpperCase()));
    const usedHexes = new Set(siblingColorways.map((p) => p.colorHex.trim().toUpperCase()));
    const palette = [
      '#111111',
      '#EAE8E1',
      '#1B2436',
      '#9E3E24',
      '#4A5568',
      '#8B7355',
      '#2F4F4F',
      '#6B2D2D',
    ];
    const nextHex = palette.find((hex) => !usedHexes.has(hex)) || '#2C2C2E';

    setProductForm((prev) => {
      const baseSlug = prev.slug
        .trim()
        .toLowerCase()
        .replace(/-(?:color|c\d+)$/i, '');
      const baseSku = prev.sku
        .trim()
        .toUpperCase()
        .replace(/-C\d*$/i, '');

      let idx = Math.max(2, siblingColorways.length + 1);
      while (
        (baseSlug && takenSlugs.has(`${baseSlug}-c${idx}`)) ||
        (baseSku && takenSkus.has(`${baseSku}-C${idx}`))
      ) {
        idx += 1;
      }

      return {
        ...prev,
        sku: baseSku ? `${baseSku}-C${idx}` : '',
        slug: baseSlug ? `${baseSlug}-c${idx}` : '',
        colorName: nextHex,
        colorHex: nextHex,
        imageUrl: '',
        imagePublicId: '',
        secondaryImageUrl: '',
        secondaryImagePublicId: '',
        galleryImages: [],
      };
    });
  };

  const uploadImageFile = async (slot: 'front' | 'back', file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please drop or select an image file.');
      return;
    }
    setUploadingSlot(slot);
    setError(null);
    try {
      const oldPublicId =
        slot === 'front'
          ? productForm.imagePublicId || undefined
          : productForm.secondaryImagePublicId || undefined;
      const uploaded = await adminService.uploadImage(file, 'products', oldPublicId);
      if (slot === 'front') {
        setProductForm((prev) => ({
          ...prev,
          imageUrl: uploaded.secureUrl,
          imagePublicId: uploaded.publicId,
        }));
        setNotice('Front image uploaded.');
      } else {
        setProductForm((prev) => ({
          ...prev,
          secondaryImageUrl: uploaded.secureUrl,
          secondaryImagePublicId: uploaded.publicId,
        }));
        setNotice('Back image uploaded.');
      }
    } catch (err) {
      setError(extractErr(err, 'Image upload failed. Please try again.'));
    } finally {
      setUploadingSlot(null);
    }
  };

  const uploadGalleryFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setError('Please drop or select image files.');
      return;
    }
    setUploadingSlot('gallery');
    setError(null);
    const uploadedUrls: string[] = [];
    try {
      for (const file of imageFiles) {
        const uploaded = await adminService.uploadImage(file, 'products');
        uploadedUrls.push(uploaded.secureUrl);
      }
      setProductForm((prev) => ({
        ...prev,
        galleryImages: [...(prev.galleryImages || []), ...uploadedUrls],
      }));
      setNotice(
        uploadedUrls.length === 1
          ? 'Gallery image uploaded.'
          : `${uploadedUrls.length} gallery images uploaded.`
      );
    } catch (err) {
      if (uploadedUrls.length > 0) {
        setProductForm((prev) => ({
          ...prev,
          galleryImages: [...(prev.galleryImages || []), ...uploadedUrls],
        }));
      }
      setError(extractErr(err, 'Gallery image upload failed. Please try again.'));
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleFileInputChange = (slot: 'front' | 'back') => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void uploadImageFile(slot, file);
  };

  const handleDropZoneDrop = (slot: 'front' | 'back') => (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingSlot(null);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadImageFile(slot, file);
  };

  const handleDropZoneDragOver =
    (slot: 'front' | 'back' | 'gallery') => (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!uploading) setDraggingSlot(slot);
    };

  const handleGalleryInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) void uploadGalleryFiles(files);
    e.target.value = '';
  };

  const handleGalleryDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingSlot(null);
    if (uploading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadGalleryFiles(e.dataTransfer.files);
    }
  };

  const handleMoveGalleryImage = (index: number, delta: -1 | 1) => {
    setProductForm((prev) => {
      const list = [...(prev.galleryImages || [])];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, galleryImages: list };
    });
  };

  const handleRemoveGalleryImage = (index: number) => {
    setProductForm((prev) => ({
      ...prev,
      galleryImages: (prev.galleryImages || []).filter((_, idx) => idx !== index),
    }));
  };

  const handleSwapFrontBackImages = () => {
    setProductForm((prev) => ({
      ...prev,
      imageUrl: prev.secondaryImageUrl || prev.imageUrl,
      imagePublicId: prev.secondaryImagePublicId || '',
      secondaryImageUrl: prev.imageUrl,
      secondaryImagePublicId: prev.imagePublicId || '',
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!productForm.imageUrl) {
      setError('Please upload a front product image.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...productForm,
        categoryCode: resolveCategoryCode(productForm.categoryCode),
      };
      if (editingProductId) {
        await catalogService.updateProduct(editingProductId, payload);
        await onSaved(`Updated product ${payload.sku}.`);
      } else {
        await catalogService.createProduct(payload);
        await onSaved(`Created product ${payload.sku}.`);
      }
    } catch (err) {
      setError(extractErr(err, 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-2xl bg-white text-black border border-black p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product editor"
          className="absolute top-4 right-4 p-1.5 border border-transparent hover:border-black cursor-pointer"
        >
          <X size={18} />
        </button>

        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555]">
          LAGIISM // CATALOG
        </p>
        <h3 className="text-xl font-black uppercase tracking-[-0.03em] mt-1">
          {editingProductId ? `EDIT PRODUCT #${editingProductId}` : 'NEW PRODUCT'}
        </h3>

        {(editingProductId !== null || siblingColorways.length > 0) && (
          <div className="mt-4 border border-[#D4D2CA] bg-[#F9F9F9] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#555555]">
                COLORWAYS ({siblingColorways.length})
              </span>
              {editingProductId !== null && (
                <button
                  type="button"
                  onClick={startNewColorwayFromForm}
                  className="border border-black bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors cursor-pointer"
                >
                  + ADD COLOR
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {siblingColorways.map((variant) => {
                const isCurrent = editingProductId === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      const { id, ...rest } = variant;
                      setEditingProductId(id);
                      setError(null);
                      setProductForm({
                        ...rest,
                        categoryCode: resolveCategoryCode(rest.categoryCode),
                        galleryImages: rest.galleryImages || [],
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                      isCurrent
                        ? 'border-black bg-black text-white'
                        : 'border-black/40 bg-white text-black hover:border-black'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 border inline-block shrink-0 ${
                        isCurrent ? 'border-white' : 'border-black'
                      }`}
                      style={{ backgroundColor: variant.colorHex }}
                    />
                    <span>{variant.sku || variant.colorName}</span>
                  </button>
                );
              })}
              {editingProductId === null && siblingColorways.length > 0 && (
                <span className="inline-flex items-center gap-1.5 border border-dashed border-[#9E3E24] bg-[#9E3E24]/10 text-[#9E3E24] px-2.5 py-1 font-mono text-[10px] font-bold uppercase">
                  NEW COLOR (UNSAVED)
                </span>
              )}
            </div>
          </div>
        )}

        {notice && (
          <div className="mt-4 border border-black bg-[#F4F4F4] px-3 py-2 font-mono text-xs">
            {notice}
          </div>
        )}
        {error && (
          <div className="mt-4 border border-red-700 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">SKU</label>
              <input
                required
                value={productForm.sku}
                onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                placeholder="LG-D01-T04"
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Slug</label>
              <input
                required
                value={productForm.slug}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlugManuallyEdited(val.trim().length > 0);
                  setProductForm({ ...productForm, slug: val });
                }}
                placeholder="lg-tee-04"
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Price (VND)</label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={
                  productForm.priceVnd > 0 ? productForm.priceVnd.toLocaleString('vi-VN') : ''
                }
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setProductForm({
                    ...productForm,
                    priceVnd: digits ? Number(digits) : 0,
                  });
                }}
                placeholder="450.000"
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Product Name (EN)
              </label>
              <input
                required
                value={productForm.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setProductForm((prev) => ({
                    ...prev,
                    name: nextName,
                    slug:
                      !editingProductId && !slugManuallyEdited
                        ? suggestUniqueSlug(nextName)
                        : prev.slug,
                  }));
                }}
                className="w-full border border-black bg-white px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Product Name (VI)
              </label>
              <input
                value={productForm.nameVi || ''}
                onChange={(e) => setProductForm({ ...productForm, nameVi: e.target.value })}
                className="w-full border border-black bg-white px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Category</label>
              <select
                value={productForm.categoryCode}
                onChange={(e) =>
                  setProductForm({ ...productForm, categoryCode: e.target.value })
                }
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              >
                {categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Collection
              </label>
              <select
                value={productForm.dropCode || ''}
                onChange={(e) =>
                  setProductForm({ ...productForm, dropCode: e.target.value || null })
                }
                className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
              >
                <option value="">NONE</option>
                {drops.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Color</label>
              <div className="flex items-center border border-black bg-white">
                <input
                  type="color"
                  aria-label="Pick color swatch"
                  title="Pick swatch color"
                  value={
                    /^#[0-9A-Fa-f]{6}$/.test(productForm.colorHex)
                      ? productForm.colorHex
                      : '#2C2C2E'
                  }
                  onChange={(e) => {
                    const hex = e.target.value.toUpperCase();
                    setProductForm((prev) => ({
                      ...prev,
                      colorHex: hex,
                      colorName: hex,
                    }));
                  }}
                  className="w-10 h-[34px] border-r border-black bg-white p-0.5 cursor-pointer shrink-0"
                />
                <input
                  required
                  value={productForm.colorHex}
                  onChange={(e) => {
                    const hex = e.target.value.toUpperCase();
                    setProductForm((prev) => ({
                      ...prev,
                      colorHex: hex,
                      colorName: hex,
                    }));
                  }}
                  placeholder="#2C2C2E"
                  className="w-full px-2.5 py-2 text-xs font-mono uppercase bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase mb-1.5">
              Available Sizes
            </label>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_SIZES.map((sz) => {
                const selected = productForm.sizes.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setProductForm((prev) => {
                        const exists = prev.sizes.includes(sz);
                        if (exists && prev.sizes.length === 1) return prev;
                        return {
                          ...prev,
                          sizes: exists
                            ? prev.sizes.filter((s) => s !== sz)
                            : [...prev.sizes, sz],
                        };
                      });
                    }}
                    className={`px-3 py-1.5 font-mono text-xs font-bold uppercase border border-black cursor-pointer transition-colors ${
                      selected
                        ? 'bg-black text-white'
                        : 'bg-white text-black hover:bg-[#F4F4F4]'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Front, Back & Extra Detail Gallery */}
          <div className="border border-[#D4D2CA] bg-[#F9F9F9] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-black">
                PRODUCT IMAGES (FRONT &amp; BACK HOVER)
              </span>
              {productForm.imageUrl && productForm.secondaryImageUrl && (
                <button
                  type="button"
                  onClick={handleSwapFrontBackImages}
                  className="border border-black bg-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
                >
                  SWAP FRONT ⇄ BACK
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block font-mono text-[10px] font-bold uppercase text-[#333333]">
                  Front Image (Required)
                </span>
                <label
                  onDragOver={handleDropZoneDragOver('front')}
                  onDragLeave={() => setDraggingSlot(null)}
                  onDrop={handleDropZoneDrop('front')}
                  className={`relative flex flex-col items-center justify-center min-h-[156px] border-2 border-dashed p-3 text-center transition-colors cursor-pointer ${
                    draggingSlot === 'front'
                      ? 'border-[#9E3E24] bg-[#9E3E24]/10'
                      : 'border-black/40 bg-white hover:border-black'
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={handleFileInputChange('front')}
                    className="sr-only"
                  />
                  {uploadingSlot === 'front' ? (
                    <span className="font-mono text-[11px] font-bold uppercase text-black">
                      UPLOADING...
                    </span>
                  ) : productForm.imageUrl ? (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={productForm.imageUrl}
                        alt="Front preview"
                        className="w-24 h-28 object-cover border border-black bg-[#EAE8E1]"
                      />
                      <span className="font-mono text-[10px] uppercase text-[#555555]">
                        DROP OR CLICK TO REPLACE
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[#555555]">
                      <ImagePlus size={22} aria-hidden="true" />
                      <span className="font-mono text-[10px] font-bold uppercase text-black">
                        DROP FRONT IMAGE HERE
                      </span>
                      <span className="font-mono text-[10px] uppercase">OR CLICK TO BROWSE</span>
                    </div>
                  )}
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="block font-mono text-[10px] font-bold uppercase text-[#333333]">
                    Back Image (Optional · Hover)
                  </span>
                  {productForm.secondaryImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm((prev) => ({
                          ...prev,
                          secondaryImageUrl: '',
                          secondaryImagePublicId: '',
                        }))
                      }
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                      <span>REMOVE</span>
                    </button>
                  )}
                </div>
                <label
                  onDragOver={handleDropZoneDragOver('back')}
                  onDragLeave={() => setDraggingSlot(null)}
                  onDrop={handleDropZoneDrop('back')}
                  className={`relative flex flex-col items-center justify-center min-h-[156px] border-2 border-dashed p-3 text-center transition-colors cursor-pointer ${
                    draggingSlot === 'back'
                      ? 'border-[#9E3E24] bg-[#9E3E24]/10'
                      : 'border-black/40 bg-white hover:border-black'
                  }`}
                >
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={handleFileInputChange('back')}
                    className="sr-only"
                  />
                  {uploadingSlot === 'back' ? (
                    <span className="font-mono text-[11px] font-bold uppercase text-black">
                      UPLOADING...
                    </span>
                  ) : productForm.secondaryImageUrl ? (
                    <div className="flex flex-col items-center gap-2">
                      <img
                        src={productForm.secondaryImageUrl}
                        alt="Back preview"
                        className="w-24 h-28 object-cover border border-black bg-[#EAE8E1]"
                      />
                      <span className="font-mono text-[10px] uppercase text-[#555555]">
                        DROP OR CLICK TO REPLACE
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[#555555]">
                      <ImagePlus size={22} aria-hidden="true" />
                      <span className="font-mono text-[10px] font-bold uppercase text-black">
                        DROP BACK IMAGE HERE
                      </span>
                      <span className="font-mono text-[10px] uppercase">OR CLICK TO BROWSE</span>
                    </div>
                  )}
                </label>
              </div>
            </div>

            <div className="pt-2 border-t border-[#D4D2CA] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-[#333333]">
                  EXTRA DETAIL GALLERY ({(productForm.galleryImages || []).length})
                </span>
                <span className="font-mono text-[10px] uppercase text-[#666666]">
                  SHOWN IN PRODUCT DETAILS
                </span>
              </div>

              {(productForm.galleryImages || []).length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {(productForm.galleryImages || []).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="border border-black bg-white p-1.5 flex flex-col gap-1.5"
                    >
                      <img
                        src={url}
                        alt={`Detail photo ${idx + 1}`}
                        className="w-full aspect-[4/5] object-cover bg-[#EAE8E1]"
                      />
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveGalleryImage(idx, -1)}
                            title="Move left"
                            className="border border-black/40 px-1.5 py-0.5 hover:bg-black hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={idx === (productForm.galleryImages || []).length - 1}
                            onClick={() => handleMoveGalleryImage(idx, 1)}
                            title="Move right"
                            className="border border-black/40 px-1.5 py-0.5 hover:bg-black hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            →
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveGalleryImage(idx)}
                          title="Remove image"
                          className="text-red-700 hover:opacity-75 p-0.5 cursor-pointer"
                        >
                          <Trash2 size={12} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <label
                onDragOver={handleDropZoneDragOver('gallery')}
                onDragLeave={() => setDraggingSlot(null)}
                onDrop={handleGalleryDrop}
                className={`flex items-center justify-center gap-2 border-2 border-dashed px-3 py-4 text-center transition-colors cursor-pointer ${
                  draggingSlot === 'gallery'
                    ? 'border-[#9E3E24] bg-[#9E3E24]/10'
                    : 'border-black/40 bg-white hover:border-black'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading}
                  onChange={handleGalleryInputChange}
                  className="sr-only"
                />
                <ImagePlus size={16} aria-hidden="true" />
                <span className="font-mono text-[10px] font-bold uppercase text-black">
                  {uploadingSlot === 'gallery'
                    ? 'UPLOADING GALLERY IMAGES...'
                    : 'DROP MULTIPLE IMAGES HERE OR CLICK TO ADD'}
                </span>
              </label>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase mb-1">Description</label>
            <textarea
              rows={3}
              value={productForm.description || ''}
              onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
              className="w-full border border-black bg-white px-2.5 py-2 text-xs"
            />
          </div>

          {/* Prominent Storefront Visibility & Stock Status Controls */}
          <div className="border-2 border-black bg-[#FAFAFA] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-black/15 pb-2">
              <span className="font-mono text-[11px] font-black uppercase tracking-[0.06em] text-black">
                STOREFRONT VISIBILITY &amp; STOCK STATUS
              </span>
              <span
                className={`px-2.5 py-0.5 border font-mono text-[10px] font-bold uppercase ${
                  !productForm.active
                    ? 'border-red-700 bg-red-100 text-red-800'
                    : productForm.outOfStock
                      ? 'border-amber-700 bg-amber-100 text-amber-900'
                      : 'border-emerald-700 bg-emerald-100 text-emerald-900'
                }`}
              >
                {!productForm.active
                  ? 'INACTIVE (HIDDEN)'
                  : productForm.outOfStock
                    ? 'OUT OF STOCK'
                    : 'ACTIVE · IN STOCK'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Visibility Toggle Button */}
              <button
                type="button"
                onClick={() =>
                  setPendingStatusAction({ kind: 'active', nextValue: !productForm.active })
                }
                className={`flex items-start justify-between gap-3 border-2 p-3 text-left cursor-pointer transition-colors ${
                  productForm.active
                    ? 'border-emerald-700 bg-emerald-50/70 hover:bg-emerald-100/80'
                    : 'border-red-700 bg-red-50/70 hover:bg-red-100/80'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-black uppercase text-black">
                    {productForm.active ? (
                      <Eye size={14} className="text-emerald-800 shrink-0" aria-hidden="true" />
                    ) : (
                      <EyeOff size={14} className="text-red-700 shrink-0" aria-hidden="true" />
                    )}
                    <span>{productForm.active ? 'ACTIVE ON STOREFRONT' : 'INACTIVE (HIDDEN)'}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#444444] leading-snug">
                    {productForm.active
                      ? 'Shown on website to customers. Click to hide.'
                      : 'Hidden from website. Customers cannot see this product.'}
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 font-mono text-[10px] font-bold uppercase border ${
                    productForm.active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-red-700 text-white border-red-700'
                  }`}
                >
                  {productForm.active ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Stock Status Toggle Button */}
              <button
                type="button"
                onClick={() =>
                  setPendingStatusAction({
                    kind: 'outOfStock',
                    nextValue: !Boolean(productForm.outOfStock),
                  })
                }
                className={`flex items-start justify-between gap-3 border-2 p-3 text-left cursor-pointer transition-colors ${
                  productForm.outOfStock
                    ? 'border-amber-700 bg-amber-50/80 hover:bg-amber-100/80'
                    : 'border-black bg-white hover:bg-[#F4F4F4]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-black uppercase text-black">
                    {productForm.outOfStock ? (
                      <PackageX size={14} className="text-amber-800 shrink-0" aria-hidden="true" />
                    ) : (
                      <PackageCheck size={14} className="text-emerald-800 shrink-0" aria-hidden="true" />
                    )}
                    <span>{productForm.outOfStock ? 'OUT OF STOCK' : 'IN STOCK'}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#444444] leading-snug">
                    {productForm.outOfStock
                      ? 'Shown as sold out. Customers cannot place orders.'
                      : 'Available for customers to add to bag & order.'}
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 font-mono text-[10px] font-bold uppercase border ${
                    productForm.outOfStock
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'bg-black text-white border-black'
                  }`}
                >
                  {productForm.outOfStock ? 'SOLD OUT' : 'ACTIVE'}
                </span>
              </button>
            </div>
            {/* Pre-Order Product Type */}
            <div className="border-t border-black/15 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(productForm.preOrder)}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      preOrder: e.target.checked,
                      preOrderDays: e.target.checked ? prev.preOrderDays : null,
                    }))
                  }
                  className="w-4 h-4 accent-black"
                />
                <div>
                  <span className="block font-mono text-[11px] font-black uppercase text-black">
                    PRE-ORDER PRODUCT
                  </span>
                  <span className="block font-mono text-[10px] text-[#555555]">
                    Adds extra production lead time to cart, checkout &amp; order email delivery window.
                  </span>
                </div>
              </label>

              {productForm.preOrder && (
                <div className="flex items-center gap-2 shrink-0">
                  <label className="font-mono text-[10px] uppercase text-[#555555]">
                    EXTRA DAYS (OPTIONAL)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={productForm.preOrderDays ?? ''}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        preOrderDays: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    placeholder="Default"
                    className="w-24 border border-black bg-white px-2 py-1 font-mono text-xs"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-black px-4 py-2.5 font-mono text-xs uppercase cursor-pointer"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
            >
              {saving ? 'SAVING...' : editingProductId ? 'UPDATE PRODUCT' : 'CREATE PRODUCT'}
            </button>
          </div>
        </form>
      </div>

      {/* Warning Popup Modal before changing Storefront Visibility or Stock Status */}
      {pendingStatusAction && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-black p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <h4 className="font-mono text-sm font-black uppercase">
                  {pendingStatusAction.kind === 'active'
                    ? pendingStatusAction.nextValue
                      ? 'SHOW PRODUCT ON STOREFRONT?'
                      : 'HIDE PRODUCT FROM STOREFRONT?'
                    : pendingStatusAction.nextValue
                      ? 'MARK PRODUCT AS OUT OF STOCK?'
                      : 'MARK PRODUCT AS IN STOCK?'}
                </h4>
                <p className="text-xs text-[#333333] leading-relaxed">
                  {pendingStatusAction.kind === 'active'
                    ? pendingStatusAction.nextValue
                      ? 'This product will become visible on the public website once you save.'
                      : 'Setting this product to INACTIVE will hide it completely from the website for all users once you save.'
                    : pendingStatusAction.nextValue
                      ? 'Marking this product as OUT OF STOCK will block customers from adding it to bag or placing orders once you save.'
                      : 'Marking this product as IN STOCK will allow customers to add it to bag and place orders again once you save.'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              <button
                type="button"
                onClick={() => setPendingStatusAction(null)}
                className="border border-black px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                BACK
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingStatusAction.kind === 'active') {
                    setProductForm((prev) => ({ ...prev, active: pendingStatusAction.nextValue }));
                  } else {
                    setProductForm((prev) => ({
                      ...prev,
                      outOfStock: pendingStatusAction.nextValue,
                    }));
                  }
                  setPendingStatusAction(null);
                }}
                className="bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] cursor-pointer"
              >
                CONFIRM CHANGE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
