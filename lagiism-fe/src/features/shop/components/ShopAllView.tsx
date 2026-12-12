import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useInfiniteScroll } from '../../../hooks/useInfiniteScroll';
import { Product, ShopAllCategory, SizeOption } from '../../../types/store';
import { groupProductsByFamily } from '../../../utils/productVariants';
import { filterAndSortCatalog } from '../../../utils/storeLogic';
import { ProductCard } from './ProductCard';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface ShopAllViewProps {
  products?: Product[];
  categories?: { id: ShopAllCategory; label: string }[];
  selectedCategory: ShopAllCategory;
  activeCollectionLabel?: string | null;
  onClearCollection?: () => void;
  searchQuery: string;
  sortOrder: 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC';
  onCategoryChange: (cat: ShopAllCategory) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC') => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: SizeOption) => void;
}

export const ShopAllView: React.FC<ShopAllViewProps> = ({
  products = [],
  categories = [{ id: 'ALL', label: 'ALL' }],
  selectedCategory,
  activeCollectionLabel,
  onClearCollection,
  searchQuery,
  sortOrder,
  onCategoryChange,
  onSearchChange,
  onSortChange,
  onSelectProduct,
  onQuickAdd,
}) => {
  const filtered = filterAndSortCatalog(products, {
    category: selectedCategory,
    query: searchQuery,
    sort: sortOrder,
  });

  const filteredFamilies = groupProductsByFamily(
    filtered,
    (p) => p.specs.sku,
    (p) => p.name
  );

  const { visibleCount, hasMore, sentinelRef } = useInfiniteScroll({
    totalItems: filteredFamilies.length,
    batchSize: 4,
    resetKey: `${selectedCategory}|${searchQuery}|${sortOrder}`,
  });

  const visibleFamilies = filteredFamilies.slice(0, visibleCount);
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardTriggersRef = useRef<ScrollTrigger[]>([]);
  const [showFilterBar, setShowFilterBar] = useState(true);
  const lastScrollYRef = useRef(0);

  // Hide sticky search/filter bar when scrolling down; reveal immediately when scrolling up
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 120) {
        setShowFilterBar(true);
      } else if (currentY > lastScrollYRef.current + 8) {
        setShowFilterBar(false);
      } else if (currentY < lastScrollYRef.current - 8) {
        setShowFilterBar(true);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 1. Editorial header entrance, layout observers, and prefers-reduced-motion cleanup (same as homepage)
  useGSAP(
    () => {
      const root = sectionRef.current;
      if (!root) return;

      let refreshTimer: number | null = null;
      let lastHeight = root.offsetHeight;

      const scheduleRefresh = () => {
        if (refreshTimer !== null) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => {
          ScrollTrigger.refresh();
        }, 120);
      };

      const checkHeightAndRefresh = () => {
        const nextHeight = root.offsetHeight;
        if (Math.abs(nextHeight - lastHeight) > 4) {
          lastHeight = nextHeight;
          scheduleRefresh();
        }
      };

      const mm = gsap.matchMedia();

      mm.add(
        '(prefers-reduced-motion: no-preference)',
        () => {
          gsap.fromTo(
            '[data-shop-header]',
            { y: 16, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.55,
              stagger: 0.08,
              ease: 'power2.out',
              clearProps: 'transform,opacity,visibility',
            }
          );

          return () => {
            cardTriggersRef.current.forEach((st) => st.kill());
            cardTriggersRef.current = [];
            const cards = root.querySelectorAll<HTMLElement>('[data-reveal-card]');
            if (cards.length > 0) {
              gsap.set(cards, { clearProps: 'transform,opacity,visibility' });
              cards.forEach((el) => el.removeAttribute('data-card-animated'));
            }
          };
        },
        root
      );

      const ro = new ResizeObserver(checkHeightAndRefresh);
      ro.observe(root);

      const onMediaLoad = (event: Event) => {
        if (event.target instanceof HTMLImageElement) {
          checkHeightAndRefresh();
        }
      };
      root.addEventListener('load', onMediaLoad, true);

      return () => {
        if (refreshTimer !== null) window.clearTimeout(refreshTimer);
        ro.disconnect();
        root.removeEventListener('load', onMediaLoad, true);
        mm.revert();
      };
    },
    { scope: sectionRef, revertOnUpdate: true }
  );

  // 2. Dynamically mounted product cards (infinite scroll + category/search/sort filter changes)
  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    cardTriggersRef.current = cardTriggersRef.current.filter((st) => {
      if (!st.trigger || !st.trigger.isConnected) {
        st.kill();
        return false;
      }
      return true;
    });

    const newCards = Array.from(
      root.querySelectorAll<HTMLElement>('[data-reveal-card]:not([data-card-animated])')
    );
    if (newCards.length === 0) return;

    newCards.forEach((el) => el.setAttribute('data-card-animated', 'pending'));
    gsap.set(newCards, { y: 20, autoAlpha: 0 });

    const created = ScrollTrigger.batch(newCards, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) => {
        batch.forEach((el) => el.setAttribute('data-card-animated', 'done'));
        gsap.to(batch, {
          y: 0,
          autoAlpha: 1,
          duration: 0.55,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform,opacity,visibility',
          overwrite: true,
        });
      },
    });

    cardTriggersRef.current.push(...created);
    ScrollTrigger.refresh();
  }, [selectedCategory, searchQuery, sortOrder, visibleFamilies.length, products.length]);

  return (
    <section ref={sectionRef} className="w-full pt-14 bg-[#F4F3EF]">
      {/* Full-Bleed Page Title */}
      <div className="w-full px-4 py-5 border-b border-[#D4D2CA] flex flex-wrap items-center justify-between gap-3">
        <h1 data-shop-header className="text-3xl md:text-5xl font-black uppercase tracking-[-0.03em] text-black leading-none">
          {activeCollectionLabel ? activeCollectionLabel : 'SHOP ALL'}
        </h1>
        {activeCollectionLabel && onClearCollection && (
          <button
            type="button"
            onClick={onClearCollection}
            className="font-mono text-[11px] font-bold uppercase tracking-widest border border-[#111111] px-3 py-1.5 text-[#111111] hover:bg-[#111111] hover:text-[#F4F3EF] transition-colors cursor-pointer"
          >
            CLEAR FILTER ✕
          </button>
        )}
      </div>

      {/* Sticky Filter Bar — hides while scrolling down, reveals when scrolling up */}
      <div
        className={`sticky top-14 z-30 w-full bg-[#F4F3EF]/95 backdrop-blur-sm border-0 rounded-none transition-[transform,opacity] duration-200 ease-out ${
          showFilterBar
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-full px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filter Tabs (borderless, hover preserved) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                aria-pressed={selectedCategory === cat.id}
                className={`min-h-[40px] font-mono text-[11px] font-bold uppercase px-3.5 py-2 border-0 rounded-none cursor-pointer transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#0E0E0E] text-[#F4F3EF]'
                    : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Sort, Inline Search & Clear (borderless, hover preserved) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Filter archive by keyword"
              placeholder="FILTER ARCHIVE..."
              className="min-h-[40px] border-0 rounded-none bg-[#EAE8E1] hover:bg-[#E2E0D8] focus:bg-[#E2E0D8] focus:outline-none px-3 py-2 font-mono text-xs uppercase text-[#111111] placeholder:text-[#6E6D68] w-44 sm:w-52 transition-colors"
            />
            <label htmlFor="archive-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="archive-sort"
              value={sortOrder}
              onChange={(e) =>
                onSortChange(
                  e.target.value as 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC'
                )
              }
              className="min-h-[40px] border-0 rounded-none bg-[#F4F3EF] hover:bg-[#EAE8E1] focus:outline-none px-3 py-2 font-mono text-xs font-bold uppercase text-[#111111] cursor-pointer transition-colors"
            >
              <option value="FEATURED">SORT: FEATURED</option>
              <option value="PRICE_ASC">PRICE: LOW → HIGH</option>
              <option value="PRICE_DESC">PRICE: HIGH → LOW</option>
            </select>
            {(selectedCategory !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  onCategoryChange('ALL');
                  onSearchChange('');
                }}
                className="min-h-[40px] font-mono text-[11px] uppercase px-3 py-2 border-0 rounded-none text-[#6E6D68] hover:bg-[#EAE8E1] hover:text-[#111111] cursor-pointer transition-colors"
              >
                RESET ×
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-Bleed Zero-Gap Product Grid with Infinite Scroll */}
      <div className="w-full">
        {filteredFamilies.length === 0 ? (
          <div className="py-20 text-center border-b border-[#D4D2CA] bg-[#F4F3EF]">
            <p className="font-mono text-sm uppercase font-normal text-black">
              NO GARMENTS MATCH CURRENT FILTER
            </p>
            <button
              type="button"
              onClick={() => {
                onCategoryChange('ALL');
                onSearchChange('');
              }}
              className="mt-4 bg-black text-white px-5 py-2.5 font-mono text-xs font-normal uppercase cursor-pointer"
            >
              RESET FILTERS
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 px-3 py-3 border-0 rounded-none">
              {visibleFamilies.map((family) => (
                <div key={family.key} data-reveal-card className="min-w-0">
                  <ProductCard
                    product={family.primary}
                    colorVariants={family.variants}
                    onSelectProduct={onSelectProduct}
                    onQuickAdd={onQuickAdd}
                  />
                </div>
              ))}
            </div>

            {/* Infinite Scroll Sentinel */}
            <div ref={sentinelRef} className="w-full flex justify-center">
              {hasMore ? (
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#555555] py-5">
                  LOADING MORE GARMENTS ({visibleFamilies.length} / {filteredFamilies.length})...
                </div>
              ) : (
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#767676] py-4 w-full text-center">
                  ALL
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
