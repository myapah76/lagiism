import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product, SizeOption } from '../../../types/store';
import {
  cacheSingleProduct,
  prefetchProductForNavigation,
  seedProductCache,
} from '../../../utils/productCache';
import { formatVND } from '../../../utils/storeLogic';

interface ProductDetailViewProps {
  product: Product;
  colorVariants?: Product[];
  relatedProducts: Product[];
  onBack: () => void;
  onAddToBag: (product: Product, size: SizeOption) => void;
  onBuyNow: (product: Product, size: SizeOption) => void;
  onSelectProduct: (product: Product) => void;
}

const TEE_SIZE_CHART = [
  { size: '1', chest: '58', length: '66', shoulder: '53', fit: '1m55–1m65 · 48–58 kg' },
  { size: '2', chest: '61', length: '69', shoulder: '56', fit: '1m65–1m75 · 58–68 kg' },
  { size: '3', chest: '64', length: '72', shoulder: '59', fit: '1m75–1m82 · 68–78 kg' },
  { size: '4', chest: '67', length: '75', shoulder: '62', fit: '1m82+ · 78–90 kg' },
] as const;

const DENIM_SIZE_CHART = [
  { size: '1', waist: '74', length: '103', hem: '25', fit: '1m58–1m68 · 50–60 kg' },
  { size: '2', waist: '78', length: '106', hem: '26', fit: '1m68–1m76 · 60–70 kg' },
  { size: '3', waist: '82', length: '109', hem: '27', fit: '1m76–1m83 · 70–80 kg' },
  { size: '4', waist: '86', length: '112', hem: '28', fit: '1m83+ · 80–92 kg' },
] as const;

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  colorVariants = [],
  relatedProducts,
  onBack,
  onAddToBag,
  onBuyNow,
  onSelectProduct,
}) => {
  const [selectedSize, setSelectedSize] = useState<SizeOption>(
    product.sizes.includes('2') ? '2' : product.sizes[0] || '2'
  );
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const isDenim = product.category === 'DENIM';

  const images = useMemo(
    () =>
      [
        product.image,
        product.secondaryImage,
        ...(product.galleryImages || []),
      ].filter(
        (src, idx, arr): src is string => Boolean(src) && arr.indexOf(src) === idx
      ),
    [product.image, product.secondaryImage, product.galleryImages]
  );

  const swatches = useMemo(
    () => (colorVariants.length > 0 ? colorVariants : [product]),
    [colorVariants, product]
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setSelectedSize(product.sizes.includes('2') ? '2' : product.sizes[0] || '2');
  }, [product.id, product.sizes]);

  // Seed related products into client cache & preload their view 1 hero images
  useEffect(() => {
    if (relatedProducts.length > 0) {
      seedProductCache(relatedProducts);
    }
  }, [relatedProducts]);

  return (
    <section className="w-full pt-14 pb-16 bg-[#F4F3EF] border-0 rounded-none">
      {/* Top Breadcrumb / Back Action */}
      <div className="w-full px-4 md:px-6 py-3.5 flex items-center justify-between border-0 rounded-none">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-black hover:underline cursor-pointer border-0 rounded-none"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          BACK TO ARCHIVE
        </button>
        <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#555555]">
          {product.category} // {product.specs.sku}
        </span>
      </div>

      {/* Edge-to-Edge Zero-Gap 2-Column Editorial Split */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-0 border-0 rounded-none items-start">
        {/* Left: Free-Scrolling Full-Bleed Stacked Gallery (No Scroll Snap, No Inner Scroll Container) */}
        <div className="w-full flex flex-col gap-0 border-0 rounded-none bg-[#F4F4F4]">
          {images.map((src, idx) => (
            <img
              key={`${src}-slide-${idx}`}
              src={src}
              alt={`${product.name} view ${idx + 1}`}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding={idx === 0 ? 'sync' : 'async'}
              fetchPriority={idx === 0 ? 'high' : 'auto'}
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover border-0 rounded-none"
            />
          ))}
        </div>

        {/* Right: Sticky Product Panel */}
        <div className="w-full lg:sticky lg:top-14 lg:self-start bg-[#F4F3EF] p-6 md:p-10 border-0 rounded-none">
          <div>
            <h1 className="text-2xl md:text-3xl font-black uppercase tracking-[-0.03em] text-black">
              {product.name}
            </h1>
            <p className="font-mono text-xs uppercase text-[#555555] mt-1">
              {product.nameVi}
            </p>

            <div className="mt-5 flex items-baseline justify-between gap-3 border-0 rounded-none">
              <span className="font-mono-tabular text-2xl font-bold text-black">
                {formatVND(product.priceVnd)}
              </span>
              {product.outOfStock && (
                <span className="bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] border-0 rounded-none">
                  OUT OF STOCK
                </span>
              )}
            </div>

            {product.description && (
              <p className="mt-5 text-sm leading-relaxed text-[#1A1C1C] whitespace-pre-line">
                {product.description}
              </p>
            )}

            {/* COLOUR Selector — Square Swatch Only + Centered 4px Active Indicator Dot */}
            <div className="mt-7 border-0 rounded-none">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#555555] mb-2.5">
                COLOUR
              </div>
              <div className="flex flex-wrap items-start gap-3">
                {swatches.map((variant) => {
                  const isSelected = variant.id === product.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        if (!isSelected) onSelectProduct(variant);
                      }}
                      aria-label={variant.colorName || 'Select colour'}
                      aria-pressed={isSelected}
                      className="flex flex-col items-center border-0 rounded-none bg-transparent p-0 cursor-pointer"
                    >
                      <span
                        className="block w-7 h-7 border-0 rounded-none"
                        style={{ backgroundColor: variant.colorHex || '#B8B5AD' }}
                      />
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 block w-1 h-1 border-0 rounded-none ${
                          isSelected ? 'bg-black' : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SIZE Selector — Flat Borderless Squares + Collapsible SIZE GUIDE */}
            <div className="mt-6 border-0 rounded-none">
              <div className="flex items-center justify-between mb-2.5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#555555]">
                  SIZE
                </div>
                <button
                  type="button"
                  onClick={() => setShowSizeGuide((prev) => !prev)}
                  aria-expanded={showSizeGuide}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-black hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  <span>SIZE GUIDE</span>
                  <ChevronDown
                    size={12}
                    aria-hidden="true"
                    className={`transition-transform duration-150 ${
                      showSizeGuide ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 border-0 rounded-none">
                {product.sizes.map((size) => {
                  const isSelected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={isSelected}
                      className={`py-3 font-mono text-xs font-bold uppercase border-0 rounded-none cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-black text-white'
                          : 'bg-[#F5F5F5] text-black hover:bg-[#EAE8E1]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {showSizeGuide && (
                <div className="mt-3 bg-[#EAE8E1]/65 p-3.5 border-0 rounded-none">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-black">
                      {isDenim
                        ? 'BAGGY DENIM MEASUREMENTS (CM)'
                        : 'BOXY TEE MEASUREMENTS (CM)'}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-[#555555]">
                      SIZE 1 – 4
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px] border-collapse">
                      <thead>
                        <tr className="text-[#555555] uppercase">
                          <th className="py-1.5 pr-2 font-bold">SIZE</th>
                          {isDenim ? (
                            <>
                              <th className="py-1.5 px-2 font-bold">WAIST</th>
                              <th className="py-1.5 px-2 font-bold">LENGTH</th>
                              <th className="py-1.5 px-2 font-bold">HEM</th>
                            </>
                          ) : (
                            <>
                              <th className="py-1.5 px-2 font-bold">CHEST</th>
                              <th className="py-1.5 px-2 font-bold">LENGTH</th>
                              <th className="py-1.5 px-2 font-bold">SHOULDER</th>
                            </>
                          )}
                          <th className="py-1.5 pl-2 text-right font-bold">FIT GUIDE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {isDenim
                          ? DENIM_SIZE_CHART.map((row, idx) => (
                              <tr
                                key={row.size}
                                className={idx % 2 === 1 ? 'bg-[#F4F3EF]/60' : ''}
                              >
                                <td className="py-1.5 pr-2 font-bold text-black">{row.size}</td>
                                <td className="py-1.5 px-2 text-black">{row.waist}</td>
                                <td className="py-1.5 px-2 text-black">{row.length}</td>
                                <td className="py-1.5 px-2 text-black">{row.hem}</td>
                                <td className="py-1.5 pl-2 text-right text-[#444444]">
                                  {row.fit}
                                </td>
                              </tr>
                            ))
                          : TEE_SIZE_CHART.map((row, idx) => (
                              <tr
                                key={row.size}
                                className={idx % 2 === 1 ? 'bg-[#F4F3EF]/60' : ''}
                              >
                                <td className="py-1.5 pr-2 font-bold text-black">{row.size}</td>
                                <td className="py-1.5 px-2 text-black">{row.chest}</td>
                                <td className="py-1.5 px-2 text-black">{row.length}</td>
                                <td className="py-1.5 px-2 text-black">{row.shoulder}</td>
                                <td className="py-1.5 pl-2 text-right text-[#444444]">
                                  {row.fit}
                                </td>
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#555555]">
                    * Tolerance ±1–2 cm due to artisanal wash &amp; distressing. For a more relaxed
                    streetwear drape, size up by 1.
                  </p>
                </div>
              )}
            </div>

            {/* Primary CTAs — ONLY Elements With Crisp 1px Black Borders */}
            <div className="mt-7 space-y-2.5">
              <button
                type="button"
                data-testid="pdp-add-to-bag"
                disabled={Boolean(product.outOfStock)}
                onClick={() => {
                  if (!product.outOfStock) onAddToBag(product, selectedSize);
                }}
                className="w-full bg-black text-white border border-black rounded-none py-4 text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {product.outOfStock
                  ? 'OUT OF STOCK — UNAVAILABLE'
                  : `ADD TO BAG — ${formatVND(product.priceVnd)}`}
              </button>

              {!product.outOfStock && (
                <button
                  type="button"
                  data-testid="pdp-buy-now"
                  onClick={() => onBuyNow(product, selectedSize)}
                  className="w-full bg-white text-black border border-black rounded-none py-4 text-xs font-bold uppercase tracking-[0.08em] hover:bg-black hover:text-white transition-colors cursor-pointer"
                >
                  BUY NOW — GO TO CHECKOUT
                </button>
              )}
            </div>

            {/* Technical Garment Specification Table (Borderless) */}
            <div className="mt-8 border-0 rounded-none bg-[#EAE8E1]/60">
              <div className="bg-black text-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.06em] border-0 rounded-none">
                GARMENT TECHNICAL MANIFEST
              </div>
              <dl className="text-xs font-mono border-0 rounded-none">
                <div className="grid grid-cols-2 px-3.5 py-2.5 border-0">
                  <dt className="text-[#555555] uppercase">WEIGHT / SPEC</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.gsm}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5 border-0 bg-[#F4F3EF]/60">
                  <dt className="text-[#555555] uppercase">COMPOSITION</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.fabric}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5 border-0">
                  <dt className="text-[#555555] uppercase">ORIGIN</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.origin}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5 border-0 bg-[#F4F3EF]/60">
                  <dt className="text-[#555555] uppercase">COORDINATES</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.coordinates}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Related Archive Items (Borderless) */}
      {relatedProducts.length > 0 && (
        <div className="w-full px-4 md:px-6 mt-14 border-0 rounded-none">
          <h2 className="text-lg font-black uppercase tracking-[-0.02em] pb-3 border-0 rounded-none">
            YOU MAY LIKE
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4 border-0 rounded-none">
            {relatedProducts.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                to={`/product/${encodeURIComponent(item.id)}`}
                onMouseEnter={() => prefetchProductForNavigation(item)}
                onTouchStart={() => prefetchProductForNavigation(item)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  cacheSingleProduct(item);
                  onSelectProduct(item);
                }}
                className="border-0 rounded-none bg-transparent text-left cursor-pointer group block"
              >
                <div className="aspect-[3/4] bg-[#EAE8E1] overflow-hidden border-0 rounded-none">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover border-0 rounded-none transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="pt-3 flex items-center justify-between gap-2 border-0 rounded-none">
                  <span className="text-[11px] font-bold uppercase tracking-[-0.02em] truncate text-black">
                    {item.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold shrink-0 text-black">
                    {formatVND(item.priceVnd)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
