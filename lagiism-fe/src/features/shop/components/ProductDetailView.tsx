import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Product, SizeOption } from '../../../types/store';
import { formatVND } from '../../../utils/storeLogic';

interface ProductDetailViewProps {
  product: Product;
  colorVariants?: Product[];
  relatedProducts: Product[];
  onBack: () => void;
  onAddToBag: (product: Product, size: SizeOption) => void;
  onSelectProduct: (product: Product) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  colorVariants = [],
  relatedProducts,
  onBack,
  onAddToBag,
  onSelectProduct,
}) => {
  const [selectedSize, setSelectedSize] = useState<SizeOption>('L');
  const [activeMediaIndex, setActiveMediaIndex] = useState<number>(0);

  const galleryScrollRef = useRef<HTMLDivElement | null>(null);
  const infoScrollRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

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

  useEffect(() => {
    setActiveMediaIndex(0);
    galleryScrollRef.current?.scrollTo({ top: 0 });
    infoScrollRef.current?.scrollTo({ top: 0 });
  }, [product.id]);

  const handleGalleryScroll = () => {
    const container = galleryScrollRef.current;
    if (!container || container.clientHeight === 0) return;
    const nextIndex = Math.max(
      0,
      Math.min(images.length - 1, Math.round(container.scrollTop / container.clientHeight))
    );
    if (nextIndex !== activeMediaIndex) {
      setActiveMediaIndex(nextIndex);
    }
  };

  const scrollToImage = (idx: number) => {
    setActiveMediaIndex(idx);
    const container = galleryScrollRef.current;
    const slide = slideRefs.current[idx];
    if (container && slide) {
      container.scrollTo({
        top: slide.offsetTop,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-20 pb-16">
      {/* Top Breadcrumb / Back Action */}
      <div className="flex items-center justify-between py-4 border-b border-black">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-black hover:underline cursor-pointer"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          BACK TO ARCHIVE
        </button>
        <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#555555]">
          {product.category} // {product.specs.sku}
        </span>
      </div>

      {/* Split-Screen Product Detail with Independent Left & Right Scroll */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-x border-b border-black lg:h-[calc(100vh-8.5rem)] lg:min-h-[620px] lg:overflow-hidden">
        {/* Left: Independent Vertical Scroll Gallery + Hover Vertical Image Strip */}
        <div className="relative group lg:col-span-7 bg-[#F4F4F4] border-b lg:border-b-0 lg:border-r border-black flex flex-col lg:h-full lg:overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-[#E0E0E0] bg-white flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-black">
              {product.specs.sku}
            </span>
          </div>

          {/* Hover Vertical Image Popup Strip (shows all images vertically on hover) */}
          {images.length > 1 && (
            <div
              aria-label="Product gallery quick navigation"
              className="hidden lg:flex flex-col gap-2 absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-white/95 backdrop-blur-md border border-black p-2 shadow-xl max-h-[78%] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden opacity-0 -translate-x-2 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:translate-x-0 focus-within:pointer-events-auto transition-all duration-200"
            >
              {images.map((src, idx) => (
                <button
                  key={`${src}-thumb-${idx}`}
                  type="button"
                  onClick={() => scrollToImage(idx)}
                  aria-label={`View image ${idx + 1} of ${images.length}`}
                  aria-current={activeMediaIndex === idx ? 'true' : undefined}
                  className={`relative w-14 h-20 overflow-hidden bg-[#F4F4F4] border cursor-pointer transition-all shrink-0 ${
                    activeMediaIndex === idx
                      ? 'border-black ring-2 ring-black opacity-100'
                      : 'border-[#D4D2CA] opacity-70 hover:opacity-100 hover:border-black'
                  }`}
                >
                  <img
                    src={src}
                    alt={`${product.name} preview ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Vertical Scrollable Image Stack (scroll moves to next image) */}
          <div
            ref={galleryScrollRef}
            onScroll={handleGalleryScroll}
            className="relative flex-1 lg:overflow-y-auto snap-y snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {images.map((src, idx) => (
              <div
                key={`${src}-slide-${idx}`}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                className="w-full aspect-[3/4] lg:aspect-auto lg:h-full shrink-0 snap-start bg-[#F4F4F4] flex items-center justify-center overflow-hidden border-b border-[#E0E0E0] last:border-b-0"
              >
                <img
                  src={src}
                  alt={`${product.name} view ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full ${
                    idx === 0 ? 'object-contain' : 'object-cover'
                  }`}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Right: Independent Scrollable Purchase Module + Garment Manifest */}
        <div
          ref={infoScrollRef}
          className="lg:col-span-5 bg-white p-6 md:p-8 flex flex-col justify-between lg:h-full lg:overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <div>
            <h1 className="text-2xl md:text-3xl font-black uppercase tracking-[-0.03em] text-black">
              {product.name}
            </h1>
            <p className="font-mono text-xs uppercase text-[#555555] mt-1">
              {product.nameVi}
            </p>

            <div className="mt-5 pb-5 border-b border-[#E0E0E0] flex items-baseline justify-between gap-3">
              <span className="font-mono-tabular text-2xl font-bold text-black">
                {formatVND(product.priceVnd)}
              </span>
              {product.outOfStock && (
                <span className="bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em]">
                  OUT OF STOCK
                </span>
              )}
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#1A1C1C]">
              {product.description}
            </p>

            {/* Colorway (Switches across sibling color variants sharing the same product name) */}
            <div className="mt-6">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555] mb-2">
                COLORWAY — <span className="text-black">{product.colorName}</span>
              </div>
              {colorVariants.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {colorVariants.map((variant) => {
                    const isSelected = variant.id === product.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          if (!isSelected) onSelectProduct(variant);
                        }}
                        aria-pressed={isSelected}
                        className={`inline-flex items-center gap-2 border px-3 py-2 font-mono text-xs font-bold uppercase cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-black bg-black text-white'
                            : 'border-black/40 bg-white text-black hover:border-black hover:bg-[#F4F4F4]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 border inline-block shrink-0 ${
                            isSelected ? 'border-white' : 'border-black'
                          }`}
                          style={{ backgroundColor: variant.colorHex }}
                        />
                        <span>{variant.colorName}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2.5 border border-black px-3 py-2 bg-[#F4F4F4]">
                  <span
                    className="w-4 h-4 border border-black inline-block"
                    style={{ backgroundColor: product.colorHex }}
                  />
                  <span className="font-mono text-xs font-bold uppercase">
                    {product.colorName}
                  </span>
                </div>
              )}
            </div>

            {/* Size Selector */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                  SELECT SIZE
                </span>
                <span className="font-mono text-[10px] uppercase text-[#555555]">
                  {product.specs.fit}
                </span>
              </div>
              <div className="grid grid-cols-4 border border-black">
                {product.sizes.map((size, idx) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    aria-pressed={selectedSize === size}
                    className={`py-3 font-mono text-xs font-bold uppercase cursor-pointer transition-colors ${
                      idx > 0 ? 'border-l border-black' : ''
                    } ${
                      selectedSize === size
                        ? 'bg-black text-white'
                        : 'bg-white text-black hover:bg-[#F4F4F4]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary CTA */}
            <button
              type="button"
              data-testid="pdp-add-to-bag"
              disabled={Boolean(product.outOfStock)}
              onClick={() => {
                if (!product.outOfStock) onAddToBag(product, selectedSize);
              }}
              className="mt-6 w-full bg-black text-white border border-black py-4 text-xs font-bold uppercase tracking-[0.08em] hover:bg-white hover:text-black disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-black disabled:hover:text-white transition-colors cursor-pointer"
            >
              {product.outOfStock
                ? 'OUT OF STOCK — UNAVAILABLE'
                : `ADD TO BAG — ${formatVND(product.priceVnd)}`}
            </button>

            {/* Technical Garment Specification Table */}
            <div className="mt-8 border border-black">
              <div className="bg-black text-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.06em]">
                GARMENT TECHNICAL MANIFEST
              </div>
              <dl className="divide-y divide-[#E0E0E0] text-xs font-mono">
                <div className="grid grid-cols-2 px-3.5 py-2.5">
                  <dt className="text-[#555555] uppercase">WEIGHT / SPEC</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.gsm}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5">
                  <dt className="text-[#555555] uppercase">COMPOSITION</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.fabric}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5">
                  <dt className="text-[#555555] uppercase">ORIGIN</dt>
                  <dd className="text-right font-bold text-black">
                    {product.specs.origin}
                  </dd>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5">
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

      {/* Related Archive Items */}
      {relatedProducts.length > 0 && (
        <div className="mt-14">
          <h2 className="text-lg font-black uppercase tracking-[-0.02em] pb-3 border-b border-black">
            YOU MAY LIKE
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {relatedProducts.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectProduct(item)}
                className="border border-[#E0E0E0] hover:border-black bg-white text-left cursor-pointer transition-colors"
              >
                <div className="aspect-[3/4] bg-[#F4F4F4] overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 border-t border-[#E0E0E0] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[-0.02em] truncate">
                    {item.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold shrink-0">
                    {formatVND(item.priceVnd)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
