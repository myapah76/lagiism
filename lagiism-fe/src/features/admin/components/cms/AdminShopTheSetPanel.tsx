import axios from 'axios';
import { ArrowLeftRight, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { catalogService } from '../../../../services/catalog.service';
import { cmsService } from '../../../../services/cms.service';
import { CategoryDto, HomepageAggregateDto, ProductDto } from '../../../../types/api';
import { formatVND } from '../../../../utils/storeLogic';

interface AdminShopTheSetPanelProps {
  products: ProductDto[];
  categories: CategoryDto[];
  homepage?: HomepageAggregateDto | null;
  onRefresh: () => Promise<void>;
  onRefreshHomepage?: () => Promise<void>;
}

export function AdminShopTheSetPanel({
  products,
  categories,
  homepage,
  onRefresh,
  onRefreshHomepage,
}: AdminShopTheSetPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isShownOnHomepage = homepage?.settings?.show_shop_the_set !== 'false';

  const handleToggleVisibility = async () => {
    setTogglingVisibility(true);
    setError(null);
    setNotice(null);
    try {
      const next = !isShownOnHomepage;
      await cmsService.updateSettings({ show_shop_the_set: String(next) });
      await onRefreshHomepage?.();
      setNotice(
        next
          ? 'Shop The Look / Shop The Set is now VISIBLE on the homepage.'
          : 'Shop The Look / Shop The Set is now HIDDEN from the homepage.'
      );
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update homepage visibility.'
          : 'Failed to update homepage visibility.'
      );
    } finally {
      setTogglingVisibility(false);
    }
  };

  const topProducts = useMemo(
    () => products.filter((p) => p.setSlot === 'TOP'),
    [products]
  );
  const bottomProducts = useMemo(
    () => products.filter((p) => p.setSlot === 'BOTTOM'),
    [products]
  );

  const unassignedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.setSlot === 'TOP' || p.setSlot === 'BOTTOM') return false;
      const matchesCat =
        categoryFilter === 'ALL' ||
        p.categoryCode.toUpperCase() === categoryFilter.toUpperCase();
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nameVi || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter]);

  const handleAssignSlot = async (product: ProductDto, nextSlot: 'TOP' | 'BOTTOM' | 'NONE') => {
    setSavingId(product.id);
    setError(null);
    setNotice(null);
    try {
      const { id, ...rest } = product;
      await catalogService.updateProduct(id, {
        ...rest,
        setSlot: nextSlot,
        outOfStock: Boolean(product.outOfStock),
      });
      setNotice(
        nextSlot === 'NONE'
          ? `Removed ${product.name} (${product.sku}) from Shop The Set.`
          : `Assigned ${product.name} (${product.sku}) to Shop The Set → ${nextSlot} LAYER.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update Shop The Set slot.'
          : 'Failed to update Shop The Set slot.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const renderSlotColumn = (
    slot: 'TOP' | 'BOTTOM',
    title: string,
    subtitle: string,
    items: ProductDto[]
  ) => {
    const oppositeSlot: 'TOP' | 'BOTTOM' = slot === 'TOP' ? 'BOTTOM' : 'TOP';
    return (
      <div className="border border-black bg-white flex flex-col">
        <div className="bg-[#F4F4F4] border-b border-black px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-mono text-xs font-black uppercase tracking-[0.06em] text-black">
              {title} ({items.length})
            </h3>
            <p className="font-mono text-[10px] uppercase text-[#555555] mt-0.5">{subtitle}</p>
          </div>
          <span className="border border-black bg-black text-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
            {slot}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="p-8 text-center font-mono text-[11px] uppercase text-[#6E6D68]">
            NO PRODUCTS ASSIGNED TO {slot} LAYER YET
          </div>
        ) : (
          <div className="divide-y divide-[#E0E0E0]">
            {items.map((p) => {
              const busy = savingId === p.id;
              return (
                <div
                  key={p.id}
                  className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFA]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-14 object-cover bg-[#EAE8E1] border border-black/20 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase truncate">{p.name}</div>
                      <div className="font-mono text-[10px] text-[#555555] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{p.sku}</span>
                        <span>·</span>
                        <span className="font-bold text-black">{formatVND(p.priceVnd)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {!p.active && (
                          <span className="border border-red-700 bg-red-100 text-red-800 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                            INACTIVE (HIDDEN)
                          </span>
                        )}
                        {p.outOfStock && (
                          <span className="border border-amber-700 bg-amber-100 text-amber-900 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                            OUT OF STOCK
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAssignSlot(p, oppositeSlot)}
                      title={`Move to ${oppositeSlot} layer`}
                      className="inline-flex items-center gap-1 border border-black bg-white px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <ArrowLeftRight size={11} aria-hidden="true" />
                      <span>TO {oppositeSlot}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAssignSlot(p, 'NONE')}
                      title="Remove from Shop The Set"
                      aria-label={`Remove ${p.name} from Shop The Set`}
                      className="inline-flex items-center gap-1 border border-red-700 bg-white text-red-700 px-2 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-red-700 hover:text-white disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-black pb-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
            CMS // HOMEPAGE MODULAR KIT BUILDER
          </p>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em] mt-1">
            SHOP THE SET MANAGEMENT
          </h2>
          <p className="font-mono text-[11px] uppercase text-[#555555] mt-1">
            CONTROL WHICH PRODUCTS APPEAR IN THE TOP LAYER &amp; BOTTOM LAYER OF SHOP THE SET
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <button
            type="button"
            disabled={togglingVisibility}
            onClick={handleToggleVisibility}
            className={`inline-flex items-center gap-1.5 border border-black px-3 py-1.5 font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 ${
              isShownOnHomepage
                ? 'bg-black text-white hover:bg-[#222222]'
                : 'bg-white text-black hover:bg-[#F4F3EF]'
            }`}
          >
            {isShownOnHomepage ? <Eye size={13} /> : <EyeOff size={13} />}
            {togglingVisibility
              ? 'SAVING...'
              : isShownOnHomepage
                ? 'SHOWN ON HOMEPAGE'
                : 'HIDDEN ON HOMEPAGE'}
          </button>
          <span className="border border-black bg-[#F4F4F4] px-3 py-1.5 font-bold uppercase">
            TOP: {topProducts.length}
          </span>
          <span className="border border-black bg-[#F4F4F4] px-3 py-1.5 font-bold uppercase">
            BOTTOM: {bottomProducts.length}
          </span>
        </div>
      </div>

      {notice && (
        <div role="status" className="border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Active Slot Columns */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {renderSlotColumn(
          'TOP',
          'TOP LAYER SLOT',
          'Tees, jackets, hoodies & shirts shown in the Top selector',
          topProducts
        )}
        {renderSlotColumn(
          'BOTTOM',
          'BOTTOM LAYER SLOT',
          'Denim, pants & shorts shown in the Bottom selector',
          bottomProducts
        )}
      </div>

      {/* Add Products from Catalog */}
      <div className="border border-black bg-white">
        <div className="bg-[#F4F4F4] border-b border-black px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-mono text-xs font-black uppercase tracking-[0.06em] text-black">
              ADD PRODUCTS TO SHOP THE SET ({unassignedProducts.length} AVAILABLE)
            </h3>
            <p className="font-mono text-[10px] uppercase text-[#555555] mt-0.5">
              CLICK + TOP OR + BOTTOM TO INCLUDE ANY CATALOG PRODUCT IN THE HOMEPAGE SET BUILDER
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH PRODUCT OR SKU..."
              aria-label="Search available products"
              className="border border-black bg-white px-3 py-1.5 font-mono text-xs uppercase w-52"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter available products by category"
              className="border border-black bg-white px-3 py-1.5 font-mono text-xs font-bold uppercase cursor-pointer"
            >
              <option value="ALL">ALL CATEGORIES</option>
              {categories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        {unassignedProducts.length === 0 ? (
          <div className="p-8 text-center font-mono text-xs uppercase text-[#6E6D68]">
            NO UNASSIGNED PRODUCTS MATCH CURRENT FILTER
          </div>
        ) : (
          <div className="divide-y divide-[#E0E0E0]">
            {unassignedProducts.map((p) => {
              const busy = savingId === p.id;
              return (
                <div
                  key={p.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAFA]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-14 object-cover bg-[#EAE8E1] border border-black/20 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase truncate">{p.name}</div>
                      <div className="font-mono text-[10px] text-[#555555] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>{p.sku}</span>
                        <span>·</span>
                        <span>{p.categoryCode}</span>
                        <span>·</span>
                        <span className="font-bold text-black">{formatVND(p.priceVnd)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAssignSlot(p, 'TOP')}
                      className="inline-flex items-center gap-1 border border-black bg-black text-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-white hover:text-black disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Plus size={11} aria-hidden="true" />
                      <span>ADD TO TOP</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAssignSlot(p, 'BOTTOM')}
                      className="inline-flex items-center gap-1 border border-black bg-white text-black px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white disabled:opacity-40 cursor-pointer transition-colors"
                    >
                      <Plus size={11} aria-hidden="true" />
                      <span>ADD TO BOTTOM</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
