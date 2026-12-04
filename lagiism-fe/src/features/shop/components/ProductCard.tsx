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
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: SizeOption) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelectProduct,
  onQuickAdd,
}) => {
  const [imgError, setImgError] = useState(false);
  const [backImgError, setBackImgError] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const viewportPrefetchedRef = useRef(false);
  const interactionPreloadedRef = useRef(false);

  const productHref = `/product/${encodeURIComponent(product.id)}`;

  const hasBackImage =
    Boolean(product.secondaryImage) &&
    product.secondaryImage !== product.image &&
    !backImgError;

  // Viewport prefetching: warm cache & preload view 1 image as card enters viewport
  useEffect(() => {
    const el = cardRef.current;
    if (!el || viewportPrefetchedRef.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      viewportPrefetchedRef.current = true;
      cacheSingleProduct(product);
      preloadImageOnce(product.image);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (!viewportPrefetchedRef.current) {
            viewportPrefetchedRef.current = true;
            cacheSingleProduct(product);
            preloadImageOnce(product.image);
          }
          observer.disconnect();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product]);

  // Desktop hover + Mobile touchStart: prefetch full ProductDetailResponse + gallery images
  const handlePrefetchIntent = () => {
    if (interactionPreloadedRef.current) return;
    interactionPreloadedRef.current = true;
    prefetchProductForNavigation(product);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Allow Cmd/Ctrl/Shift/middle-click to open in new tab natively
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    cacheSingleProduct(product);
    onSelectProduct(product);
  };

  return (
    <article
      ref={cardRef}
      data-testid={`product-card-${product.id}`}
      onMouseEnter={handlePrefetchIntent}
      onTouchStart={handlePrefetchIntent}
      className="group relative h-full bg-[#F4F3EF] border-0 rounded-none flex flex-col select-none"
    >
      {/* Full-Bleed Image Container — swaps cleanly to back image on hover */}
      <div className="relative w-full aspect-[3/4] p-0 bg-[#EAE8E1] overflow-hidden border-0 rounded-none">
        <Link
          to={productHref}
          onClick={handleLinkClick}
          aria-label={`View details for ${product.name}`}
          className="block w-full h-full cursor-pointer border-0 rounded-none"
        >
          {!imgError ? (
            <>
              <img
                src={product.image}
                alt={`${product.name} front`}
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
                  src={product.secondaryImage}
                  alt={`${product.name} back`}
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
              <span className="font-mono text-xs uppercase text-[#6E6D68]">
                {product.name}
              </span>
            </div>
          )}
        </Link>

        {/* Out of Stock Badge */}
        {product.outOfStock && (
          <span className="pointer-events-none absolute top-3 left-3 bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] border-0 rounded-none">
            OUT OF STOCK
          </span>
        )}
      </div>

      {/* 2-State Hover Swap Metadata Bar: Name + Price -> Sizes + Color Swatch Only */}
      <div className="relative min-h-[58px] border-0 rounded-none bg-[#F4F3EF] px-2 py-3 overflow-hidden">
        {/* Default State: Bold Product Name + Normal Price */}
        <div className="flex flex-col items-center justify-center text-center gap-1 transition-all duration-150 group-hover:opacity-0 group-hover:-translate-y-2 group-focus-within:opacity-0 group-focus-within:-translate-y-2">
          <Link
            to={productHref}
            onClick={handleLinkClick}
            className="w-full font-mono text-[11px] font-normal uppercase tracking-[0.04em] text-[#111111] truncate cursor-pointer border-0 rounded-none"
          >
            {product.name}
          </Link>
          <span className="font-mono-tabular text-[11px] font-normal text-[#555555] whitespace-nowrap">
            {formatVND(product.priceVnd)}
          </span>
        </div>

        {/* Hover State: Numeric Sizes (normal weight) + Color Swatch Square Only (no color text) */}
        <div
          className="absolute inset-0 px-2 flex flex-col items-center justify-center gap-1.5 opacity-0 translate-y-2 pointer-events-none transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto bg-[#F4F3EF] border-0 rounded-none"
          aria-label={`Quick size selection for ${product.name}`}
        >
          <div className="flex items-center justify-center gap-1.5">
            {product.outOfStock ? (
              <span className="font-mono text-[10px] font-normal uppercase tracking-[0.06em] text-[#9E3E24]">
                OUT OF STOCK
              </span>
            ) : (
              product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onQuickAdd(product, size);
                  }}
                  aria-label={`Add ${product.name} size ${size} to bag`}
                  className="min-w-[26px] h-6 font-mono text-[11px] font-normal px-1.5 text-[#111111] bg-transparent border-0 rounded-none hover:bg-[#0E0E0E] hover:text-[#F4F3EF] transition-colors cursor-pointer"
                >
                  {size}
                </button>
              ))
            )}
          </div>

          <span
            className="w-3.5 h-3.5 border-0 rounded-none inline-block"
            style={{ backgroundColor: product.colorHex }}
            title={product.colorName}
            aria-label={product.colorName}
          />
        </div>
      </div>
    </article>
  );
};
