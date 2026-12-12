import axios from 'axios';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { catalogService } from '../../../../services/catalog.service';
import { CategoryDto, DropCollectionDto, ProductDto } from '../../../../types/api';
import { groupProductsByFamily } from '../../../../utils/productVariants';
import { AdminPagination } from '../common/AdminPagination';
import { CategoryEditorModal } from './CategoryEditorModal';
import { DropEditorModal } from './DropEditorModal';
import { ProductEditorModal } from './ProductEditorModal';

interface AdminCatalogPanelProps {
  products: ProductDto[];
  categories: CategoryDto[];
  drops?: DropCollectionDto[];
  activeSection?: 'PRODUCTS' | 'CATEGORIES' | 'DROPS';
  onSectionChange?: (section: 'PRODUCTS' | 'CATEGORIES' | 'DROPS') => void;
  onRefresh: () => Promise<void>;
}

export function AdminCatalogPanel({
  products,
  categories,
  drops = [],
  activeSection,
  onSectionChange,
  onRefresh,
}: AdminCatalogPanelProps) {
  const [internalSubTab, setInternalSubTab] = useState<'PRODUCTS' | 'CATEGORIES' | 'DROPS'>(
    activeSection || 'PRODUCTS'
  );
  const subTab = activeSection ?? internalSubTab;
  const setSubTab = (next: 'PRODUCTS' | 'CATEGORIES' | 'DROPS') => {
    setInternalSubTab(next);
    onSectionChange?.(next);
  };

  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedVariantByFamily, setSelectedVariantByFamily] = useState<Record<string, number>>(
    {}
  );
  const [productPage, setProductPage] = useState(1);
  const [productPageSize, setProductPageSize] = useState(10);
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDto | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingDrop, setEditingDrop] = useState<DropCollectionDto | null>(null);
  const [showDropModal, setShowDropModal] = useState(false);
  const [togglingDropId, setTogglingDropId] = useState<number | null>(null);
  const [pendingProductToggle, setPendingProductToggle] = useState<
    null | { product: ProductDto; kind: 'active' | 'outOfStock'; nextValue: boolean }
  >(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const allProductFamilies = useMemo(
    () =>
      groupProductsByFamily(
        products,
        (p) => p.sku,
        (p) => p.name
      ),
    [products]
  );

  const filteredFamilies = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return allProductFamilies.filter((family) =>
      family.variants.some((p) => {
        const matchesCat =
          categoryFilter === 'ALL' ||
          p.categoryCode.toUpperCase() === categoryFilter.toUpperCase();
        if (!matchesCat) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.nameVi || '').toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.colorName || '').toLowerCase().includes(q)
        );
      })
    );
  }, [allProductFamilies, productSearch, categoryFilter]);

  useEffect(() => {
    setProductPage(1);
  }, [productSearch, categoryFilter, productPageSize]);

  const totalProductPages = Math.max(1, Math.ceil(filteredFamilies.length / productPageSize));
  const safeProductPage = Math.min(productPage, totalProductPages);
  const paginatedFamilies = useMemo(() => {
    const start = (safeProductPage - 1) * productPageSize;
    return filteredFamilies.slice(start, start + productPageSize);
  }, [filteredFamilies, safeProductPage, productPageSize]);

  const extractErr = (err: unknown, fallback: string) =>
    axios.isAxiosError(err) ? err.response?.data?.message || fallback : fallback;

  const handleConfirmProductToggle = async () => {
    if (!pendingProductToggle) return;
    const { product, kind, nextValue } = pendingProductToggle;
    setUpdatingStatus(true);
    setError(null);
    setNotice(null);
    try {
      const { id, ...rest } = product;
      await catalogService.updateProduct(id, {
        ...rest,
        active: kind === 'active' ? nextValue : product.active,
        outOfStock: kind === 'outOfStock' ? nextValue : Boolean(product.outOfStock),
      });
      setPendingProductToggle(null);
      setNotice(
        kind === 'active'
          ? `Product ${product.sku} is now ${nextValue ? 'ACTIVE on storefront' : 'INACTIVE (hidden from storefront)'}.`
          : `Product ${product.sku} marked as ${nextValue ? 'OUT OF STOCK' : 'IN STOCK'}.`
      );
      await onRefresh();
    } catch (err) {
      setPendingProductToggle(null);
      setError(extractErr(err, 'Failed to update product status.'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteProduct = async (p: ProductDto) => {
    if (!window.confirm(`Delete product ${p.sku} (${p.name})?`)) return;
    setError(null);
    setNotice(null);
    try {
      await catalogService.deleteProduct(p.id);
      setNotice(`Deleted product ${p.sku}.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to delete product.'));
    }
  };

  const handleDeleteCategory = async (c: CategoryDto) => {
    if (!window.confirm(`Delete category ${c.code} (${c.title})?`)) return;
    setError(null);
    setNotice(null);
    try {
      await catalogService.deleteCategory(c.id);
      setNotice(`Deleted category ${c.code}.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to delete category.'));
    }
  };

  const handleToggleDropNewArrival = async (drop: DropCollectionDto) => {
    setTogglingDropId(drop.id);
    setError(null);
    setNotice(null);
    try {
      const next = !drop.newArrival;
      await catalogService.setDropNewArrival(drop.id, next);
      setNotice(
        next
          ? `${drop.name} is now featured in NEW ARRIVALS on the storefront header.`
          : `${drop.name} removed from NEW ARRIVALS.`
      );
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to update New Arrivals status.'));
    } finally {
      setTogglingDropId(null);
    }
  };

  const handleDeleteDrop = async (drop: DropCollectionDto) => {
    if (!window.confirm(`Delete drop ${drop.name} (${drop.code})?`)) return;
    setError(null);
    setNotice(null);
    try {
      await catalogService.deleteDrop(drop.id);
      setNotice(`Deleted drop ${drop.name}.`);
      await onRefresh();
    } catch (err) {
      setError(extractErr(err, 'Failed to delete drop.'));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-black pb-3">
        <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
          CATALOG MANAGEMENT
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('PRODUCTS')}
            className={`px-4 py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${
              subTab === 'PRODUCTS' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            PRODUCTS ({allProductFamilies.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('CATEGORIES')}
            className={`px-4 py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${
              subTab === 'CATEGORIES' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            CATEGORIES ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('DROPS')}
            className={`px-4 py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${
              subTab === 'DROPS' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            COLLECTIONS ({drops.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-4 border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      {subTab === 'PRODUCTS' ? (
        <div className="mt-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="SEARCH PRODUCT BY NAME..."
                aria-label="Search products by name"
                className="border border-black bg-[#F4F4F4] px-3 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676] w-60"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter products by category"
                className="border border-black bg-white px-3 py-2 font-mono text-xs font-bold uppercase cursor-pointer"
              >
                <option value="ALL">ALL CATEGORIES</option>
                {categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
              {(productSearch || categoryFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearch('');
                    setCategoryFilter('ALL');
                  }}
                  className="border border-black px-3 py-2 font-mono text-xs uppercase hover:bg-black hover:text-white cursor-pointer"
                >
                  RESET
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setError(null);
                setShowProductModal(true);
              }}
              className="bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase cursor-pointer self-start lg:self-auto"
            >
              + ADD PRODUCT
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-xs">
              <thead className="bg-[#F4F4F4] font-mono uppercase">
                <tr>
                  <th className="border border-black p-2.5">SKU</th>
                  <th className="border border-black p-2.5">Name</th>
                  <th className="border border-black p-2.5">Colors</th>
                  <th className="border border-black p-2.5">Category</th>
                  <th className="border border-black p-2.5">Collection</th>
                  <th className="border border-black p-2.5">Sizes</th>
                  <th className="border border-black p-2.5">Price (VND)</th>
                  <th className="border border-black p-2.5">Status</th>
                  <th className="border border-black p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFamilies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="border border-black p-8 text-center font-mono text-[#555555] uppercase"
                    >
                      NO PRODUCTS MATCH CURRENT FILTER
                    </td>
                  </tr>
                ) : (
                  paginatedFamilies.map((family) => {
                    const selectedId = selectedVariantByFamily[family.key];
                    const p =
                      family.variants.find((v) => v.id === selectedId) || family.primary;
                    return (
                    <tr key={family.key}>
                      <td className="border border-black p-2.5 font-mono whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="border border-black p-2.5 font-bold">{p.name}</td>
                      <td className="border border-black p-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {family.variants.map((variant) => {
                            const isSelected = variant.id === p.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() =>
                                  setSelectedVariantByFamily((prev) => ({
                                    ...prev,
                                    [family.key]: variant.id,
                                  }))
                                }
                                title={`${variant.sku} · ${variant.name} (${variant.colorHex})`}
                                aria-label={`Select color ${variant.colorName || variant.colorHex} for ${variant.name}`}
                                aria-pressed={isSelected}
                                className={`w-5 h-5 border cursor-pointer transition-all ${
                                  isSelected
                                    ? 'border-black ring-2 ring-black ring-offset-1'
                                    : 'border-black/40 hover:border-black'
                                }`}
                                style={{ backgroundColor: variant.colorHex || '#2C2C2E' }}
                              />
                            );
                          })}
                          {family.variants.length > 1 && (
                            <span className="font-mono text-[10px] text-[#555555] ml-0.5">
                              {family.variants.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="border border-black p-2.5 font-mono">{p.categoryCode}</td>
                      <td className="border border-black p-2.5 font-mono">
                        {p.dropCode ? (
                          <span className="border border-black bg-[#F4F3EF] px-2 py-0.5 text-[10px] font-bold uppercase">
                            {drops.find((d) => d.code.toLowerCase() === p.dropCode?.toLowerCase())?.name || p.dropCode}
                          </span>
                        ) : (
                          <span className="text-[#888888]">—</span>
                        )}
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        <div className="flex flex-wrap gap-1">
                          {(p.sizes && p.sizes.length > 0 ? p.sizes : ['S', 'M', 'L', 'XL']).map(
                            (sz) => (
                              <span
                                key={sz}
                                className="border border-black px-1.5 py-0.5 text-[10px] font-bold"
                              >
                                {sz}
                              </span>
                            )
                          )}
                        </div>
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        {p.priceVnd.toLocaleString('vi-VN')}
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingProductToggle({
                                product: p,
                                kind: 'active',
                                nextValue: !p.active,
                              })
                            }
                            title="Click to show/hide on storefront"
                            className={`px-2 py-0.5 border text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                              p.active
                                ? 'border-emerald-700 bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                : 'border-red-700 bg-red-100 text-red-800 hover:bg-red-200'
                            }`}
                          >
                            {p.active ? 'ACTIVE' : 'INACTIVE'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingProductToggle({
                                product: p,
                                kind: 'outOfStock',
                                nextValue: !Boolean(p.outOfStock),
                              })
                            }
                            title="Click to toggle stock availability"
                            className={`px-2 py-0.5 border text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                              p.outOfStock
                                ? 'border-amber-700 bg-amber-100 text-amber-900 hover:bg-amber-200'
                                : 'border-black/40 bg-white text-black hover:border-black hover:bg-[#F4F4F4]'
                            }`}
                          >
                            {p.outOfStock ? 'OUT OF STOCK' : 'IN STOCK'}
                          </button>
                        </div>
                      </td>
                      <td className="border border-black p-2.5 font-mono space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setError(null);
                            setShowProductModal(true);
                          }}
                          className="underline cursor-pointer"
                        >
                          EDIT
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="underline text-red-700 cursor-pointer"
                        >
                          DELETE
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <AdminPagination
            totalItems={filteredFamilies.length}
            currentPage={safeProductPage}
            pageSize={productPageSize}
            itemLabel="PRODUCTS"
            onPageChange={setProductPage}
            onPageSizeChange={(size) => {
              setProductPageSize(size);
              setProductPage(1);
            }}
          />
        </div>
      ) : subTab === 'CATEGORIES' ? (
        <div className="mt-6">
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setError(null);
                setShowCategoryModal(true);
              }}
              className="bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase cursor-pointer"
            >
              + ADD CATEGORY
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-xs">
              <thead className="bg-[#F4F4F4] font-mono uppercase">
                <tr>
                  <th className="border border-black p-2.5">Code</th>
                  <th className="border border-black p-2.5">Title</th>
                  <th className="border border-black p-2.5">Subtitle</th>
                  <th className="border border-black p-2.5">Order</th>
                  <th className="border border-black p-2.5">Status</th>
                  <th className="border border-black p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="border border-black p-2.5 font-mono font-bold">{c.code}</td>
                    <td className="border border-black p-2.5 font-bold">{c.title}</td>
                    <td className="border border-black p-2.5">{c.subtitle || '—'}</td>
                    <td className="border border-black p-2.5 font-mono">{c.sortOrder}</td>
                    <td className="border border-black p-2.5 font-mono">
                      {c.active ? 'ACTIVE' : 'HIDDEN'}
                    </td>
                    <td className="border border-black p-2.5 font-mono space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategory(c);
                          setError(null);
                          setShowCategoryModal(true);
                        }}
                        className="underline cursor-pointer"
                      >
                        EDIT
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c)}
                        className="underline text-red-700 cursor-pointer"
                      >
                        DELETE
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="font-mono text-xs text-[#555555]">
              Manage collections, assign products inside <strong>DETAILS</strong>, and set status to <strong>NEW ARRIVALS</strong> to feature in the storefront header.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingDrop(null);
                setError(null);
                setShowDropModal(true);
              }}
              className="bg-black text-white px-4 py-2 font-mono text-xs font-bold uppercase cursor-pointer"
            >
              + ADD COLLECTION
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-black text-left text-xs">
              <thead className="bg-[#F4F4F4] font-mono uppercase">
                <tr>
                  <th className="border border-black p-2.5">Code</th>
                  <th className="border border-black p-2.5">Collection</th>
                  <th className="border border-black p-2.5">Products</th>
                  <th className="border border-black p-2.5">Status</th>
                  <th className="border border-black p-2.5">Visibility</th>
                  <th className="border border-black p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {drops.map((d) => {
                  const linkedCount = products.filter(
                    (p) => (p.dropCode || '').toLowerCase() === d.code.toLowerCase()
                  ).length;
                  return (
                    <tr key={d.id}>
                      <td className="border border-black p-2.5 font-mono font-bold">{d.code}</td>
                      <td className="border border-black p-2.5">
                        <p className="font-bold">{d.name}</p>
                        {d.subtitle && (
                          <p className="font-mono text-[10px] text-[#666666] uppercase">
                            {d.subtitle}
                          </p>
                        )}
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDrop(d);
                            setError(null);
                            setShowDropModal(true);
                          }}
                          className="underline font-bold cursor-pointer"
                        >
                          {linkedCount} {linkedCount === 1 ? 'PRODUCT' : 'PRODUCTS'}
                        </button>
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        <button
                          type="button"
                          disabled={togglingDropId === d.id}
                          onClick={() => handleToggleDropNewArrival(d)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 border border-black text-[11px] font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 ${
                            d.newArrival
                              ? 'bg-black text-white'
                              : 'bg-white text-black hover:bg-[#F4F4F4]'
                          }`}
                        >
                          <Sparkles size={12} />
                          {d.newArrival ? 'NEW ARRIVALS' : 'ARCHIVE'}
                        </button>
                      </td>
                      <td className="border border-black p-2.5 font-mono">
                        {d.active ? 'ACTIVE' : 'HIDDEN'}
                      </td>
                      <td className="border border-black p-2.5 font-mono space-x-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDrop(d);
                            setError(null);
                            setShowDropModal(true);
                          }}
                          className="underline font-bold cursor-pointer"
                        >
                          DETAILS
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDrop(d)}
                          className="underline text-red-700 cursor-pointer"
                        >
                          DELETE
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {drops.length === 0 && (
                  <tr>
                    <td colSpan={6} className="border border-black p-6 text-center font-mono text-xs text-[#666666]">
                      No collections created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ProductEditorModal
        isOpen={showProductModal}
        initialProduct={editingProduct}
        products={products}
        categories={categories}
        drops={drops}
        onClose={() => setShowProductModal(false)}
        onSaved={async (msg) => {
          setShowProductModal(false);
          setEditingProduct(null);
          setNotice(msg);
          await onRefresh();
        }}
      />

      <CategoryEditorModal
        isOpen={showCategoryModal}
        initialCategory={editingCategory}
        onClose={() => setShowCategoryModal(false)}
        onSaved={async (msg) => {
          setShowCategoryModal(false);
          setEditingCategory(null);
          setNotice(msg);
          await onRefresh();
        }}
      />

      <DropEditorModal
        isOpen={showDropModal}
        initialDrop={editingDrop}
        products={products}
        onClose={() => setShowDropModal(false)}
        onSaved={async (msg) => {
          setShowDropModal(false);
          setEditingDrop(null);
          setNotice(msg);
          await onRefresh();
        }}
      />

      {/* Warning Popup Modal for Quick Product Visibility / Stock Toggle */}
      {pendingProductToggle && (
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
                  {pendingProductToggle.kind === 'active'
                    ? pendingProductToggle.nextValue
                      ? 'SHOW PRODUCT ON STOREFRONT?'
                      : 'HIDE PRODUCT FROM STOREFRONT?'
                    : pendingProductToggle.nextValue
                      ? 'MARK AS OUT OF STOCK?'
                      : 'MARK AS IN STOCK?'}
                </h4>
                <p className="text-xs text-[#333333] leading-relaxed">
                  <strong className="font-mono">{pendingProductToggle.product.sku}</strong> —{' '}
                  {pendingProductToggle.product.name}
                </p>
                <p className="text-xs text-[#333333] leading-relaxed">
                  {pendingProductToggle.kind === 'active'
                    ? pendingProductToggle.nextValue
                      ? 'This product will become visible on the public website immediately.'
                      : 'This product will be hidden from the website for all users immediately.'
                    : pendingProductToggle.nextValue
                      ? 'Customers will see this product as OUT OF STOCK and will be unable to place orders.'
                      : 'Customers will be able to add this product to bag and place orders again.'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setPendingProductToggle(null)}
                className="border border-black px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                BACK
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={handleConfirmProductToggle}
                className="bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-50"
              >
                {updatingStatus ? 'UPDATING...' : 'CONFIRM CHANGE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
