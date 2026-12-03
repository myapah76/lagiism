import axios from 'axios';
import { Check, Search, Sparkles, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { catalogService } from '../../../../services/catalog.service';
import { DropCollectionDto, ProductDto } from '../../../../types/api';

const EMPTY_COLLECTION: Omit<DropCollectionDto, 'id'> = {
  code: '',
  name: '',
  subtitle: '',
  description: '',
  newArrival: true,
  active: true,
  sortOrder: 0,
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
