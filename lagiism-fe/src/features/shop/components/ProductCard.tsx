import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Product, SizeOption } from '../../../types/store';
import {
  cacheSingleProduct,
  prefetchProductForNavigation,
  preloadImageOnce,
} from '../../../utils/productCache';
import { formatVND } from '../../../utils/storeLogic';

interface ProductCardProps {
  product: Product;
  colorVariants?: Product[];
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: SizeOption) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  colorVariants,
  onSelectProduct,
  onQuickAdd,
}) => {
  const variants = colorVariants && colorVariants.length > 0 ? colorVariants : [product];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(product.id);
  const [imgError, setImgError] = useState(false);
  const [backImgError, setBackImgError] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const viewportPrefetchedRef = useRef(false);
  const interactionPreloadedRef = useRef(false);

  const activeProduct =
    variants.find((v) => v.id === selectedVariantId) || product;

  useEffect(() => {
    setSelectedVariantId(product.id);
  }, [product.id]);

  useEffect(() => {
    setImgError(false);
    setBackImgError(false);
  }, [activeProduct.id]);

  const productHref = `/product/${encodeURIComponent(activeProduct.id)}`;

  const hasBackImage =
    Boolean(activeProduct.secondaryImage) &&
    activeProduct.secondaryImage !== activeProduct.image &&
    !backImgError;

  // Viewport prefetching: warm cache & preload view 1 image as card enters viewport
  useEffect(() => {
    const el = cardRef.current;
    if (!el || viewportPrefetchedRef.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      viewportPrefetchedRef.current = true;
      cacheSingleProduct(activeProduct);
      preloadImageOnce(activeProduct.image);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (!viewportPrefetchedRef.current) {
            viewportPrefetchedRef.current = true;
            cacheSingleProduct(activeProduct);
            preloadImageOnce(activeProduct.image);
          }
          observer.disconnect();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeProduct]);

  // Desktop hover + Mobile touchStart: prefetch full ProductDetailResponse + gallery images
  const handlePrefetchIntent = () => {
    if (interactionPreloadedRef.current) return;
    interactionPreloadedRef.current = true;
    prefetchProductForNavigation(activeProduct);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Allow Cmd/Ctrl/Shift/middle-click to open in new tab natively
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    cacheSingleProduct(activeProduct);
    onSelectProduct(activeProduct);
  };

  const handleSelectColor = (e: React.MouseEvent, variant: Product) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedVariantId(variant.id);
    cacheSingleProduct(variant);
    preloadImageOnce(variant.image);
  };

  return (
    <article
      ref={cardRef}
      data-testid={`product-card-${activeProduct.id}`}
      onMouseEnter={handlePrefetchIntent}
      onTouchStart={handlePrefetchIntent}
      className="group relative h-full bg-[#F4F3EF] border-0 rounded-none flex flex-col select-none"
    >
      {/* Full-Bleed Image Container — swaps cleanly to back image on hover */}
      <div className="relative w-full aspect-[3/4] p-0 bg-[#EAE8E1] overflow-hidden border-0 rounded-none">
        <Link
          to={productHref}
          onClick={handleLinkClick}
          aria-label={`View details for ${activeProduct.name}`}
          className="block w-full h-full cursor-pointer border-0 rounded-none"
        >
          {!imgError ? (
            <>
              <img
                src={activeProduct.image}
                alt={`${activeProduct.name} front`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`w-full h-full object-cover object-center border-0 rounded-none transition-all duration-300 group-hover:scale-[1.02] ${
                  hasBackImage ? 'group-hover:opacity-0 group-focus-within:opacity-0' : ''
                }`}
              />
              {hasBackImage && (
                <img
                  src={activeProduct.secondaryImage}
                  alt={`${activeProduct.name} back`}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setBackImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center border-0 rounded-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-300 group-hover:scale-[1.02]"
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-center">
              <span className="font-mono text-xs font-normal uppercase text-[#6E6D68]">
                {activeProduct.name}
              </span>
            </div>
          )}
        </Link>

        {/* Out of Stock Badge */}
        {activeProduct.outOfStock && (
          <span className="pointer-events-none absolute top-3 left-3 bg-black text-white px-2.5 py-1 font-mono text-[10px] font-normal uppercase tracking-[0.08em] border-0 rounded-none">
            OUT OF STOCK
          </span>
        )}
      </div>

      {/* 2-State Hover Swap Metadata Bar: Name + Price + Colors -> Sizes + Color Swatches */}
      <div
        className={`relative ${
          variants.length > 1 ? 'min-h-[72px]' : 'min-h-[58px]'
        } border-0 rounded-none bg-[#F4F3EF] px-2 py-3 overflow-hidden`}
      >
        {/* Default State: Product Name + Price + Color Options (when multi-color) */}
        <div className="flex flex-col items-center justify-center text-center gap-1 transition-all duration-150 group-hover:opacity-0 group-hover:-translate-y-2 group-focus-within:opacity-0 group-focus-within:-translate-y-2">
          <Link
            to={productHref}
            onClick={handleLinkClick}
            className="w-full font-mono text-[11px] font-normal uppercase tracking-[0.04em] text-[#111111] truncate cursor-pointer border-0 rounded-none"
          >
            {activeProduct.name}
          </Link>
          <span className="font-mono-tabular text-[11px] font-normal text-[#555555] whitespace-nowrap">
            {formatVND(activeProduct.priceVnd)}
          </span>
          {variants.length > 1 && (
            <div
              className="flex items-center justify-center gap-1.5 pt-1"
              aria-label={`Color options for ${activeProduct.name}`}
            >
              {variants.map((variant) => {
                const isSelected = variant.id === activeProduct.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={(e) => handleSelectColor(e, variant)}
                    title={variant.colorName || variant.colorHex}
                    aria-label={`Select color ${variant.colorName || variant.colorHex}`}
                    aria-pressed={isSelected}
                    className={`w-3 h-3 rounded-none cursor-pointer transition-all ${
                      isSelected
                        ? 'ring-1 ring-[#111111] ring-offset-1 ring-offset-[#F4F3EF]'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: variant.colorHex }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Hover State: Numeric Sizes (normal weight) + Interactive Color Swatches */}
        <div
          className="absolute inset-0 px-2 flex flex-col items-center justify-center gap-1.5 opacity-0 translate-y-2 pointer-events-none transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto bg-[#F4F3EF] border-0 rounded-none"
          aria-label={`Quick size selection for ${activeProduct.name}`}
        >
          <div className="flex items-center justify-center gap-1.5">
            {activeProduct.outOfStock ? (
              <span className="font-mono text-[10px] font-normal uppercase tracking-[0.06em] text-[#9E3E24]">
                OUT OF STOCK
              </span>
            ) : (
              activeProduct.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onQuickAdd(activeProduct, size);
                  }}
                  aria-label={`Add ${activeProduct.name} size ${size} to bag`}
                  className="min-w-[26px] h-6 font-mono text-[11px] font-normal px-1.5 text-[#111111] bg-transparent border-0 rounded-none hover:bg-[#0E0E0E] hover:text-[#F4F3EF] transition-colors cursor-pointer"
                >
                  {size}
                </button>
              ))
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5">
            {variants.map((variant) => {
              const isSelected = variant.id === activeProduct.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={(e) => handleSelectColor(e, variant)}
                  title={variant.colorName || variant.colorHex}
                  aria-label={`Select color ${variant.colorName || variant.colorHex}`}
                  aria-pressed={isSelected}
                  className={`w-3.5 h-3.5 rounded-none cursor-pointer transition-all ${
                    variants.length > 1 && isSelected
                      ? 'ring-1 ring-[#111111] ring-offset-1 ring-offset-[#F4F3EF]'
                      : variants.length > 1
                      ? 'opacity-70 hover:opacity-100'
                      : ''
                  }`}
                  style={{ backgroundColor: variant.colorHex }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
};
