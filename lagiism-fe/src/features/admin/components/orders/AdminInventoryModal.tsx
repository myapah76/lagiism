import axios from 'axios';
import { Boxes, RefreshCw, Save, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { ProductInventoryDto } from '../../../../types/api';

interface AdminInventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminInventoryModal({ isOpen, onClose }: AdminInventoryModalProps) {
  const [rows, setRows] = useState<ProductInventoryDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  // Map of `${productId}::${size}` -> edited string value
  const [draftStock, setDraftStock] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInventory = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.listInventory();
      setRows(data);
      setDraftStock({});
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to load inventory.'
          : 'Failed to load inventory.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setNotice(null);
    setError(null);
    void loadInventory();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, saving, onClose]);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.categoryCode.toUpperCase()))).sort(),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter !== 'ALL' && r.categoryCode.toUpperCase() !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.categoryCode.toLowerCase().includes(q) ||
        (r.colorName || '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, categoryFilter]);

  const dirtyEntries = useMemo(() => {
    const changes: Array<{ productId: number; size: string; stockQuantity: number }> = [];
    for (const row of rows) {
      for (const s of row.sizes) {
        const key = `${row.productId}::${s.size}`;
        if (!(key in draftStock)) continue;
        const parsed = Number.parseInt(draftStock[key], 10);
        const safeQty = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
        if (safeQty !== s.stockQuantity) {
          changes.push({
            productId: row.productId,
            size: s.size,
            stockQuantity: safeQty,
          });
        }
      }
    }
    return changes;
  }, [rows, draftStock]);

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.stock += r.totalStock;
        acc.active += r.totalActiveOrdered;
        acc.delivered += r.totalDelivered;
        return acc;
      },
      { stock: 0, active: 0, delivered: 0 }
    );
  }, [rows]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (dirtyEntries.length === 0) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminService.updateInventory(dirtyEntries);
      setRows(updated);
      setDraftStock({});
      setNotice(`Saved ${dirtyEntries.length} stock update(s).`);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save inventory.'
          : 'Failed to save inventory.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inventory Management"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-5xl bg-white text-black border-2 border-black shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-black flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F6]">
          <div>
            <div className="flex items-center gap-2">
              <Boxes size={18} aria-hidden="true" />
              <h3 className="text-xl font-black uppercase tracking-[-0.03em]">
                INVENTORY MANAGEMENT
              </h3>
            </div>
            <p className="font-mono text-[10px] uppercase text-[#555555] mt-0.5">
              PER-SIZE STOCK TRACKING · AUTO-ADJUSTED ON ORDER CREATE, RESIZE &amp; CANCEL
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || saving}
              onClick={loadInventory}
              className="inline-flex items-center gap-1.5 border border-black bg-white px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer disabled:opacity-40"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              <span>REFRESH</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Close inventory modal"
              className="p-1.5 border border-transparent hover:border-black cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* KPI Strip + Filters */}
        <div className="px-6 py-3 border-b border-black/20 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
            <span className="border border-black bg-black text-white px-2.5 py-1 font-bold">
              IN STOCK: {summary.stock}
            </span>
            <span className="border border-amber-700 bg-amber-50 text-amber-900 px-2.5 py-1 font-bold">
              ACTIVE ORDERS: {summary.active}
            </span>
            <span className="border border-emerald-700 bg-emerald-50 text-emerald-900 px-2.5 py-1 font-bold">
              DELIVERED: {summary.delivered}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#666666]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="SEARCH SKU OR PRODUCT..."
                className="border border-black bg-[#F4F4F4] pl-8 pr-3 py-1.5 font-mono text-xs uppercase text-black placeholder:text-[#767676] w-56"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter inventory by category"
              className="border border-black bg-white px-2.5 py-1.5 font-mono text-xs font-bold uppercase cursor-pointer"
            >
              <option value="ALL">ALL CATEGORIES</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {notice && (
          <div className="mx-6 mt-3 border border-emerald-700 bg-emerald-50 px-3.5 py-2 font-mono text-xs text-emerald-900">
            {notice}
          </div>
        )}
        {error && (
          <div className="mx-6 mt-3 border border-red-700 bg-red-50 px-3.5 py-2 font-mono text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Inventory Table Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading && rows.length === 0 ? (
            <div className="py-12 text-center font-mono text-xs uppercase text-[#555555]">
              LOADING INVENTORY...
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-12 text-center font-mono text-xs uppercase text-[#555555] border border-black bg-[#FAFAFA]">
              NO PRODUCTS MATCH CURRENT FILTER
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRows.map((row) => (
                <div
                  key={row.productId}
                  className="border border-black bg-white p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0 lg:w-[36%]">
                    {row.imageUrl && (
                      <img
                        src={row.imageUrl}
                        alt={row.name}
                        className="w-11 h-14 object-cover border border-black shrink-0 bg-[#F4F4F4]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px] font-bold text-[#555555]">
                          {row.sku}
                        </span>
                        <span className="border border-black/30 px-1.5 py-0.5 font-mono text-[9px] uppercase">
                          {row.categoryCode}
                        </span>
                        {row.outOfStock && (
                          <span className="border border-amber-700 bg-amber-100 text-amber-900 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                            OOS
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold uppercase truncate mt-0.5">{row.name}</p>
                      <p className="font-mono text-[10px] text-[#555555]">
                        STOCK: <strong className="text-black">{row.totalStock}</strong> · ACTIVE:{' '}
                        <strong>{row.totalActiveOrdered}</strong> · SOLD:{' '}
                        <strong>{row.totalDelivered}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Per-size editable stock inputs */}
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end flex-1">
                    {row.sizes.map((s) => {
                      const key = `${row.productId}::${s.size}`;
                      const rawValue = key in draftStock ? draftStock[key] : String(s.stockQuantity);
                      const parsed = Number.parseInt(rawValue, 10);
                      const effectiveQty = Number.isNaN(parsed) ? 0 : parsed;
                      const isDirty = key in draftStock && effectiveQty !== s.stockQuantity;
                      const isZero = effectiveQty === 0;

                      return (
                        <div
                          key={key}
                          className={`border px-2.5 py-2 min-w-[92px] ${
                            isDirty
                              ? 'border-black bg-[#FFFBEB] ring-1 ring-black'
                              : isZero
                                ? 'border-red-300 bg-red-50/40'
                                : 'border-black/30 bg-[#FAFAFA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="font-mono text-[10px] font-bold uppercase text-black">
                              SIZE {s.size}
                            </span>
                            {isDirty && (
                              <span className="font-mono text-[9px] font-bold text-amber-800">
                                EDITED
                              </span>
                            )}
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={rawValue}
                            onChange={(e) => {
                              const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                              setDraftStock((prev) => ({
                                ...prev,
                                [key]: digitsOnly,
                              }));
                            }}
                            aria-label={`Stock for ${row.sku} size ${s.size}`}
                            className={`w-full border px-2 py-1 font-mono text-xs font-bold text-center bg-white ${
                              isZero ? 'border-red-600 text-red-700' : 'border-black text-black'
                            }`}
                          />
                          <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-[#555555]">
                            <span>ORD:{s.activeOrderedQuantity}</span>
                            <span>SOLD:{s.deliveredQuantity}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Save Bar */}
        <div className="px-6 py-3.5 border-t border-black bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase text-[#555555]">
            {dirtyEntries.length > 0
              ? `${dirtyEntries.length} UNSAVED STOCK CHANGE(S)`
              : 'ALL STOCK COUNTS SAVED'}
          </span>
          <div className="flex items-center gap-2">
            {dirtyEntries.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setDraftStock({})}
                className="border border-black bg-white px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                DISCARD
              </button>
            )}
            <button
              type="button"
              disabled={saving || dirtyEntries.length === 0}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] disabled:opacity-40 cursor-pointer"
            >
              <Save size={13} aria-hidden="true" />
              <span>{saving ? 'SAVING...' : `SAVE INVENTORY (${dirtyEntries.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
