import axios from 'axios';
import { ArrowLeft, ArrowRight, Check, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { catalogService } from '../../../../services/catalog.service';
import { DropCollectionDto, DropLookbookItemDto, ProductDto } from '../../../../types/api';

const EMPTY_COLLECTION: Omit<DropCollectionDto, 'id'> = {
  code: '',
  name: '',
  subtitle: '',
  description: '',
  newArrival: true,
  active: true,
  sortOrder: 0,
  lookbookImages: [],
};

interface DropEditorModalProps {
  isOpen: boolean;
  initialDrop: DropCollectionDto | null;
  products: ProductDto[];
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

export function DropEditorModal({
  isOpen,
  initialDrop,
  products,
  onClose,
  onSaved,
}: DropEditorModalProps) {
  const [form, setForm] = useState<Omit<DropCollectionDto, 'id'>>(EMPTY_COLLECTION);
  const [lookbookImages, setLookbookImages] = useState<DropLookbookItemDto[]>([]);
  const [uploadingLookbook, setUploadingLookbook] = useState(false);
  const [dragOverLookbook, setDragOverLookbook] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(new Set());
  const [productQuery, setProductQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setProductQuery('');
    if (initialDrop) {
      const { id: _id, ...rest } = initialDrop;
      setForm({
        ...rest,
        subtitle: rest.subtitle || '',
        description: rest.description || '',
      });
      setLookbookImages(
        Array.isArray(initialDrop.lookbookImages)
          ? initialDrop.lookbookImages.map((item) => ({
              imageUrl: item.imageUrl,
              productSlugs: Array.isArray(item.productSlugs) ? [...item.productSlugs] : [],
              layout:
                item.layout === 'FULL' || item.layout === 'HALF' ? item.layout : undefined,
            }))
          : []
      );
      const initialCode = initialDrop.code.toLowerCase();
      setSelectedProductIds(
        new Set(
          products
            .filter((p) => (p.dropCode || '').toLowerCase() === initialCode)
            .map((p) => p.id)
        )
      );
    } else {
      setForm(EMPTY_COLLECTION);
      setLookbookImages([]);
      setSelectedProductIds(new Set());
    }
  }, [isOpen, initialDrop, products]);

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

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const sorted = [...products].sort((a, b) => {
      const aSelected = selectedProductIds.has(a.id) ? 0 : 1;
      const bSelected = selectedProductIds.has(b.id) ? 0 : 1;
      if (aSelected !== bSelected) return aSelected - bSelected;
      return a.name.localeCompare(b.name);
    });
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryCode.toLowerCase().includes(q) ||
        (p.dropCode || '').toLowerCase().includes(q)
    );
  }, [products, productQuery, selectedProductIds]);

  if (!isOpen) return null;

  const toggleProduct = (id: number) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const detectImageLayout = (file: File): Promise<'FULL' | 'HALF'> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img.naturalWidth > img.naturalHeight ? 'FULL' : 'HALF');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve('HALF');
      };
      img.src = url;
    });

  const uploadLookbookFiles = async (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      setError('Please select or drop valid image files (JPG, PNG, WEBP).');
      return;
    }
    setUploadingLookbook(true);
    setError(null);
    try {
      const uploadedItems: DropLookbookItemDto[] = [];
      for (const file of validFiles) {
        const [layout, uploaded] = await Promise.all([
          detectImageLayout(file),
          adminService.uploadImage(file, 'lookbook'),
        ]);
        uploadedItems.push({ imageUrl: uploaded.secureUrl, productSlugs: [], layout });
      }
      setLookbookImages((prev) => [...prev, ...uploadedItems]);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Lookbook image upload failed.'
        : 'Lookbook image upload failed.';
      setError(msg);
    } finally {
      setUploadingLookbook(false);
    }
  };

  const handleLookbookFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      void uploadLookbookFiles(files);
    }
    e.target.value = '';
  };

  const handleLookbookDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverLookbook(false);
    if (uploadingLookbook) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadLookbookFiles(e.dataTransfer.files);
    }
  };

  const toggleLookbookProductTag = (lookIdx: number, slug: string) => {
    const normalized = slug.trim().toLowerCase();
    setLookbookImages((prev) =>
      prev.map((item, idx) => {
        if (idx !== lookIdx) return item;
        const exists = item.productSlugs.includes(normalized);
        return {
          ...item,
          productSlugs: exists
            ? item.productSlugs.filter((s) => s !== normalized)
            : [...item.productSlugs, normalized],
        };
      })
    );
  };

  const setLookbookLayout = (lookIdx: number, layout: 'FULL' | 'HALF') => {
    setLookbookImages((prev) =>
      prev.map((item, idx) => (idx === lookIdx ? { ...item, layout } : item))
    );
  };

  const moveLookbookImage = (idx: number, delta: -1 | 1) => {
    setLookbookImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeLookbookImage = (idx: number) => {
    setLookbookImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const normalizedCode = form.code.trim().toLowerCase().replace(/\s+/g, '-');
      const payload: Omit<DropCollectionDto, 'id'> = {
        ...form,
        code: normalizedCode,
        name: form.name.trim(),
        subtitle: form.subtitle?.trim() || null,
        description: form.description?.trim() || null,
        lookbookImages,
      };

      if (initialDrop) {
        await catalogService.updateDrop(initialDrop.id, payload);
      } else {
        await catalogService.createDrop(payload);
      }

      // Sync product collection assignments
      const prevCode = initialDrop?.code.toLowerCase() || '';
      const updates: Promise<ProductDto>[] = [];

      for (const product of products) {
        const isChecked = selectedProductIds.has(product.id);
        const currentDrop = (product.dropCode || '').toLowerCase();
        const wasInThisCollection = Boolean(prevCode) && currentDrop === prevCode;

        if (isChecked && currentDrop !== normalizedCode) {
          const { id, ...rest } = product;
          updates.push(
            catalogService.updateProduct(id, {
              ...rest,
              dropCode: normalizedCode,
            })
          );
        } else if (!isChecked && wasInThisCollection) {
          const { id, ...rest } = product;
          updates.push(
            catalogService.updateProduct(id, {
              ...rest,
              dropCode: null,
            })
          );
        }
      }

      if (updates.length > 0) {
        await Promise.all(updates);
      }

      await onSaved(
        initialDrop
          ? `Updated collection ${payload.name} (${selectedProductIds.size} products assigned).`
          : `Created collection ${payload.name} (${selectedProductIds.size} products assigned).`
      );
      onClose();
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to save collection.'
        : 'Failed to save collection.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-black w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-black shrink-0">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#666666]">
              CATALOG // COLLECTION DETAILS
            </p>
            <h3 className="text-lg font-black uppercase tracking-tight">
              {initialDrop ? `${initialDrop.name}` : 'NEW COLLECTION'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 inline-flex items-center justify-center border border-black hover:bg-black hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
          {error && (
            <div className="border border-red-600 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Collection Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest mb-1">
                CODE / SLUG *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="drop-02"
                className="w-full border border-black px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest mb-1">
                COLLECTION NAME *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="DROP 02"
                className="w-full border border-black px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-widest mb-1">
                SUBTITLE
              </label>
              <input
                type="text"
                value={form.subtitle || ''}
                onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="NEW COLLECTION"
                className="w-full border border-black px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest mb-1">
                SORT ORDER
              </label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sortOrder: Number(e.target.value) || 0 }))
                }
                className="w-full border border-black px-3 py-2 font-mono text-xs focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-widest mb-1">
              DESCRIPTION
            </label>
            <textarea
              rows={2}
              value={form.description || ''}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Short collection summary..."
              className="w-full border border-black px-3 py-2 text-xs focus:outline-none"
            />
          </div>

          {/* Collection Status: NEW ARRIVALS vs STANDARD */}
          <div className="border border-black p-3.5 bg-[#F4F3EF] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#666666]">
                  COLLECTION STATUS
                </p>
                <p className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 mt-0.5">
                  <Sparkles size={13} />
                  {form.newArrival ? 'NEW ARRIVALS' : 'ARCHIVE / STANDARD'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, newArrival: !p.newArrival }))}
                className={`px-3 py-1.5 border border-black font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                  form.newArrival
                    ? 'bg-black text-white'
                    : 'bg-white text-black hover:bg-[#EAE8E1]'
                }`}
              >
                {form.newArrival ? 'STATUS: NEW ARRIVALS' : 'SET AS NEW ARRIVALS'}
              </button>
            </div>
            <p className="text-[11px] text-[#555555]">
              Collections with status <strong>NEW ARRIVALS</strong> appear automatically when customers hover <strong>NEW ARRIVALS</strong> in the storefront header.
            </p>

            <label className="flex items-center gap-2.5 cursor-pointer pt-2 border-t border-[#D4D2CA]">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                className="accent-black"
              />
              <span className="font-mono text-xs uppercase font-bold">
                ACTIVE (VISIBLE ON STOREFRONT)
              </span>
            </label>
          </div>

          {/* Lookbook / Runway Photos + Per-Look Product Tagging */}
          <div className="border border-black">
            <div className="px-3.5 py-2.5 bg-[#F4F4F4] border-b border-black flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase">
                LOOKBOOK / RUNWAY PHOTOS ({lookbookImages.length})
              </span>
              <label className="inline-flex items-center gap-1.5 border border-black bg-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer">
                <Upload size={12} aria-hidden="true" />
                <span>{uploadingLookbook ? 'UPLOADING...' : 'ADD LOOKBOOK PHOTOS'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingLookbook}
                  onChange={handleLookbookFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="p-3.5 space-y-3">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverLookbook(true);
                }}
                onDragLeave={() => setDragOverLookbook(false)}
                onDrop={handleLookbookDrop}
                className={`block border border-dashed px-4 py-5 text-center font-mono text-[11px] uppercase cursor-pointer transition-colors ${
                  dragOverLookbook
                    ? 'border-[#9E3E24] bg-[#FAF5F3] text-[#9E3E24]'
                    : 'border-black bg-[#FAF9F6] text-[#555555] hover:bg-[#F4F3EF]'
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingLookbook}
                  onChange={handleLookbookFileChange}
                  className="hidden"
                />
                {uploadingLookbook
                  ? 'UPLOADING LOOKBOOK PHOTOS TO CLOUDINARY...'
                  : 'DRAG & DROP MODEL LOOKBOOK PHOTOS HERE (MULTIPLE ALLOWED) OR CLICK TO BROWSE'}
              </label>

              {lookbookImages.length > 0 && (
                <div className="space-y-3">
                  {lookbookImages.map((look, lookIdx) => {
                    const taggableProducts = products.filter(
                      (p) =>
                        selectedProductIds.has(p.id) ||
                        look.productSlugs.includes(p.slug.toLowerCase())
                    );
                    const tagList = taggableProducts.length > 0 ? taggableProducts : products;
                    const currentLayout: 'FULL' | 'HALF' =
                      look.layout === 'FULL' || look.layout === 'HALF'
                        ? look.layout
                        : lookIdx % 3 === 0
                        ? 'FULL'
                        : 'HALF';
                    return (
                      <div
                        key={`${look.imageUrl}-${lookIdx}`}
                        className="border border-[#D4D2CA] bg-[#FAF9F6] p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                      >
                        <div className="sm:col-span-4 space-y-2">
                          <div
                            className={`relative bg-[#EAE8E1] overflow-hidden border border-[#D4D2CA] ${
                              currentLayout === 'FULL' ? 'aspect-[16/10]' : 'aspect-[4/5]'
                            }`}
                          >
                            <img
                              src={look.imageUrl}
                              alt={`Look ${lookIdx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 bg-black/80 text-white px-2 py-0.5 font-mono text-[9px] uppercase">
                              LOOK {String(lookIdx + 1).padStart(2, '0')} · {currentLayout === 'FULL' ? 'FULL' : '2/ROW'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={lookIdx === 0}
                                onClick={() => moveLookbookImage(lookIdx, -1)}
                                aria-label="Move look earlier"
                                className="border border-black bg-white p-1 hover:bg-black hover:text-white disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowLeft size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={lookIdx === lookbookImages.length - 1}
                                onClick={() => moveLookbookImage(lookIdx, 1)}
                                aria-label="Move look later"
                                className="border border-black bg-white p-1 hover:bg-black hover:text-white disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowRight size={12} />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeLookbookImage(lookIdx)}
                              aria-label="Remove look"
                              className="border border-black bg-white px-2 py-1 text-[#9E3E24] hover:bg-[#9E3E24] hover:text-white cursor-pointer inline-flex items-center gap-1 font-mono text-[9px] uppercase"
                            >
                              <Trash2 size={11} />
                              REMOVE
                            </button>
                          </div>
                        </div>

                        <div className="sm:col-span-8 space-y-3">
                          <div>
                            <p className="font-mono text-[10px] font-bold uppercase text-[#555555] mb-1.5">
                              IMAGE LAYOUT
                            </p>
                            <div className="inline-flex border border-black">
                              <button
                                type="button"
                                onClick={() => setLookbookLayout(lookIdx, 'FULL')}
                                aria-pressed={currentLayout === 'FULL'}
                                className={`px-3 py-1.5 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                                  currentLayout === 'FULL'
                                    ? 'bg-black text-white'
                                    : 'bg-white text-black hover:bg-[#EAE8E1]'
                                }`}
                              >
                                FULL (1 / ROW)
                              </button>
                              <button
                                type="button"
                                onClick={() => setLookbookLayout(lookIdx, 'HALF')}
                                aria-pressed={currentLayout === 'HALF'}
                                className={`px-3 py-1.5 font-mono text-[10px] font-bold uppercase border-l border-black cursor-pointer transition-colors ${
                                  currentLayout === 'HALF'
                                    ? 'bg-black text-white'
                                    : 'bg-white text-black hover:bg-[#EAE8E1]'
                                }`}
                              >
                                PORTRAIT (2 / ROW)
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <p className="font-mono text-[10px] font-bold uppercase text-[#555555]">
                              TAG PRODUCTS WORN IN THIS LOOK ({look.productSlugs.length} SELECTED)
                            </p>
                            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                              {tagList.map((p) => {
                                const isTagged = look.productSlugs.includes(p.slug.toLowerCase());
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => toggleLookbookProductTag(lookIdx, p.slug)}
                                    className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                                      isTagged
                                        ? 'bg-black text-white border-black'
                                        : 'bg-white text-black border-[#CCCCCC] hover:border-black'
                                    }`}
                                  >
                                    {isTagged ? '✓ ' : '+ '}
                                    {p.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Assign Products to This Collection */}
          <div className="border border-black">
            <div className="px-3.5 py-2.5 bg-[#F4F4F4] border-b border-black flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase">
                PRODUCTS IN THIS COLLECTION ({selectedProductIds.size} / {products.length})
              </span>
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#666666]"
                />
                <input
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search SKU or name..."
                  className="border border-black bg-white pl-7 pr-2.5 py-1 font-mono text-[11px] focus:outline-none w-52"
                />
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-[#E5E5E5]">
              {filteredProducts.map((p) => {
                const checked = selectedProductIds.has(p.id);
                const otherDrop =
                  p.dropCode &&
                  p.dropCode.toLowerCase() !== (form.code || '').trim().toLowerCase()
                    ? p.dropCode
                    : null;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProduct(p.id)}
                    className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      checked ? 'bg-[#F4F3EF]' : 'bg-white hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-4 h-4 border border-black inline-flex items-center justify-center shrink-0 ${
                          checked ? 'bg-black text-white' : 'bg-white'
                        }`}
                      >
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-10 object-cover border border-[#D4D2CA] bg-[#F4F4F4] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase truncate">{p.name}</p>
                        <p className="font-mono text-[10px] text-[#666666] uppercase">
                          {p.sku} · {p.categoryCode}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {checked ? (
                        <span className="font-mono text-[10px] font-bold uppercase bg-black text-white px-2 py-0.5">
                          IN COLLECTION
                        </span>
                      ) : otherDrop ? (
                        <span className="font-mono text-[10px] uppercase text-[#666666] border border-[#D4D2CA] px-2 py-0.5">
                          CURRENT: {otherDrop}
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] uppercase text-[#999999]">
                          UNASSIGNED
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              {filteredProducts.length === 0 && (
                <p className="p-4 text-center font-mono text-xs text-[#666666]">
                  No products match &ldquo;{productQuery}&rdquo;.
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="border border-black px-4 py-2 font-mono text-xs uppercase hover:bg-[#F4F4F4] cursor-pointer"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'SAVING...' : initialDrop ? 'SAVE COLLECTION' : 'CREATE COLLECTION'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
