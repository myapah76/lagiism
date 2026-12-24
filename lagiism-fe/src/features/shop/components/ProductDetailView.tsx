import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product, SizeOption } from '../../../types/store';
import {
  cacheSingleProduct,
  prefetchProductForNavigation,
  seedProductCache,
} from '../../../utils/productCache';
import { findSizeGuideForCategory, SizeGuideChart } from '../../../utils/sizeGuides';
import { formatVND } from '../../../utils/storeLogic';

interface ProductDetailViewProps {
  product: Product;
  colorVariants?: Product[];
  relatedProducts: Product[];
  sizeGuides?: SizeGuideChart[];
  checkoutEnabled?: boolean;
  onBack: () => void;
  onAddToBag: (product: Product, size: SizeOption) => void;
  onBuyNow: (product: Product, size: SizeOption) => void;
  onSelectProduct: (product: Product) => void;
  onSelectColorVariant?: (variant: Product) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  colorVariants = [],
  relatedProducts,
  sizeGuides = [],
  checkoutEnabled = true,
  onBack,
  onAddToBag,
  onBuyNow,
  onSelectProduct,
  onSelectColorVariant,
}) => {
  const [selectedSize, setSelectedSize] = useState<SizeOption>(
    product.sizes.includes('2') ? '2' : product.sizes[0] || '2'
  );
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const mobileGalleryRef = useRef<HTMLDivElement | null>(null);

  const activeSizeGuide = useMemo(
    () => findSizeGuideForCategory(sizeGuides, product.category),
    [sizeGuides, product.category]
  );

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
    setActiveImageIndex(0);
    if (mobileGalleryRef.current) {
      mobileGalleryRef.current.scrollTo({ left: 0 });
    }
  }, [product.id, product.sizes]);

  // Seed related products into client cache & preload their view 1 hero images
  useEffect(() => {
    if (relatedProducts.length > 0) {
      seedProductCache(relatedProducts);
    }
  }, [relatedProducts]);

  // Asynchronously prefetch full product details & gallery images for all other color variants
  useEffect(() => {
    if (swatches.length <= 1) return;
    const otherColors = swatches.filter((v) => v.id !== product.id);
    otherColors.forEach((variant) => {
      void prefetchProductForNavigation(variant);
    });
  }, [product.id, swatches]);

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
        {/* Left: Horizontal Swipe Carousel on Mobile (< lg), Full-Bleed Vertical Stack on Desktop (lg+) */}
        <div className="w-full relative border-0 rounded-none bg-[#F4F4F4]">
          <div
            ref={mobileGalleryRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.clientWidth > 0) {
                const idx = Math.round(el.scrollLeft / el.clientWidth);
                setActiveImageIndex(Math.min(Math.max(idx, 0), Math.max(images.length - 1, 0)));
              }
            }}
            className="w-full flex flex-row overflow-x-auto snap-x snap-mandatory scroll-smooth lg:flex-col lg:overflow-visible lg:snap-none gap-0 border-0 rounded-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {images.map((src, idx) => (
              <div
                key={`${src}-slide-${idx}`}
                className="w-full shrink-0 snap-start lg:shrink lg:snap-align-none"
              >
                <img
                  src={src}
                  alt={`${product.name} view ${idx + 1}`}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding={idx === 0 ? 'sync' : 'async'}
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block object-cover border-0 rounded-none"
                />
              </div>
            ))}
          </div>

          {images.length > 1 && (
            <div className="lg:hidden flex items-center justify-between px-4 py-2.5 bg-[#F4F3EF]">
              <div className="flex items-center gap-1.5">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`View image ${idx + 1}`}
                    onClick={() => {
                      setActiveImageIndex(idx);
                      if (mobileGalleryRef.current) {
                        mobileGalleryRef.current.scrollTo({
                          left: idx * mobileGalleryRef.current.clientWidth,
                          behavior: 'smooth',
                        });
                      }
                    }}
                    className={`h-1 transition-all cursor-pointer border-0 rounded-none ${
                      activeImageIndex === idx ? 'w-5 bg-[#111111]' : 'w-2 bg-[#C8C5BC]'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-[#555555]">
                {activeImageIndex + 1} / {images.length}
              </span>
            </div>
          )}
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
              {product.outOfStock ? (
                <span className="bg-black text-white px-2.5 py-1 font-mono text-[10px] font-normal uppercase tracking-[0.08em] border-0 rounded-none">
                  OUT OF STOCK
                </span>
              ) : product.preOrder ? (
                <span className="bg-black text-white px-2.5 py-1 font-mono text-[10px] font-normal uppercase tracking-[0.08em] border-0 rounded-none">
                  PRE-ORDER{product.preOrderDays ? ` (+${product.preOrderDays} DAYS)` : ''}
                </span>
              ) : null}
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
                      onMouseEnter={() => {
                        if (!isSelected) void prefetchProductForNavigation(variant);
                      }}
                      onClick={() => {
                        if (!isSelected) {
                          if (onSelectColorVariant) {
                            onSelectColorVariant(variant);
                          } else {
                            onSelectProduct(variant);
                          }
                        }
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
                <div className="font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-[#555555]">
                  SIZE
                </div>
                {activeSizeGuide && activeSizeGuide.rows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide((prev) => !prev)}
                    aria-expanded={showSizeGuide}
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-black hover:underline cursor-pointer bg-transparent border-0 p-0"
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
                )}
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

              {showSizeGuide && activeSizeGuide && activeSizeGuide.rows.length > 0 && (
                <div className="mt-3 bg-[#EAE8E1]/65 p-3.5 border-0 rounded-none">
                  {activeSizeGuide.title && (
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-black">
                        {activeSizeGuide.title}
                      </span>
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full table-fixed text-left font-mono text-[11px] border-collapse">
                      <thead>
                        <tr className="text-[#555555] uppercase">
                          {activeSizeGuide.columns.map((col, colIdx) => (
                            <th
                              key={colIdx}
                              className="py-1.5 pr-3 font-normal text-left"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {activeSizeGuide.rows.map((row, rowIdx) => (
                          <tr
                            key={rowIdx}
                            className={rowIdx % 2 === 1 ? 'bg-[#F4F3EF]/60' : ''}
                          >
                            {activeSizeGuide.columns.map((_, colIdx) => (
                              <td
                                key={colIdx}
                                className="py-1.5 pr-3 font-normal text-left text-black"
                              >
                                {row[colIdx] || '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {activeSizeGuide.note && (
                    <p className="mt-2 font-mono text-[10px] font-normal leading-relaxed text-[#555555]">
                      {activeSizeGuide.note}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Primary CTAs — Online Bag/Checkout or Instagram DM Mode */}
            <div className="mt-7 space-y-2.5">
              {checkoutEnabled ? (
                <>
                  <button
                    type="button"
                    data-testid="pdp-add-to-bag"
                    disabled={Boolean(product.outOfStock)}
                    onClick={() => {
                      if (!product.outOfStock) onAddToBag(product, selectedSize);
                    }}
                    className="w-full bg-white text-black border-0 rounded-none py-4 text-xs font-normal uppercase tracking-[0.08em] hover:bg-black hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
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
                      className="w-full bg-white text-black border-0 rounded-none py-4 text-xs font-normal uppercase tracking-[0.08em] hover:bg-black hover:text-white transition-colors cursor-pointer"
                    >
                      BUY NOW — GO TO CHECKOUT
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="pdp-order-instagram"
                    disabled={Boolean(product.outOfStock)}
                    onClick={() => {
                      if (!product.outOfStock) onAddToBag(product, selectedSize);
                    }}
                    className="w-full bg-[#111111] text-[#F4F3EF] border-0 rounded-none py-4 text-xs font-normal uppercase tracking-[0.08em] hover:bg-[#2A2A2A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {product.outOfStock
                      ? 'OUT OF STOCK — UNAVAILABLE'
                      : `NHẮN INSTAGRAM ĐẶT HÀNG — ${formatVND(product.priceVnd)}`}
                  </button>
                  {!product.outOfStock && (
                    <p className="font-mono text-[10px] font-normal text-[#555555] leading-relaxed">
                      Thông tin sản phẩm (tên, size {selectedSize}, giá, link) sẽ tự động sao chép
                      vào bộ nhớ tạm để bạn dán nhanh vào tin nhắn Instagram.
                    </p>
                  )}
                </>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Related Archive Items (Horizontal Swipe on Mobile, 4-Col Grid on Desktop) */}
      {relatedProducts.length > 0 && (
        <div className="w-full px-4 md:px-6 mt-14 border-0 rounded-none">
          <h2 className="text-lg font-normal uppercase tracking-[0.04em] pb-3 border-0 rounded-none">
            YOU MAY LIKE
          </h2>
          <div className="flex flex-row overflow-x-auto snap-x snap-mandatory gap-3 pb-2 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:snap-none mt-4 border-0 rounded-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                className="w-[68vw] sm:w-[44vw] shrink-0 snap-start lg:w-auto lg:shrink border-0 rounded-none bg-transparent text-left cursor-pointer group block"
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
