import React from 'react';
import { ProductCard } from '../../shop/components/ProductCard';
import { DropFilterCategory, Product, SizeOption } from '../../../types/store';
import { ProductFamily } from '../../../utils/productVariants';

interface HomeDropCollectionProps {
  dropLabel: string;
  coordinates: string;
  tabs: { id: DropFilterCategory; label: string }[];
  activeCategory: DropFilterCategory;
  visibleFamilies: ProductFamily<Product>[];
  totalCount: number;
  hasMore: boolean;
  sentinelRef: React.RefObject<HTMLDivElement | null>;
  onCategoryChange: (cat: DropFilterCategory) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: SizeOption) => void;
}

export const HomeDropCollection: React.FC<HomeDropCollectionProps> = ({
  dropLabel,
  coordinates,
  tabs,
  activeCategory,
  visibleFamilies,
  totalCount,
  hasMore,
  sentinelRef,
  onCategoryChange,
  onSelectProduct,
  onQuickAdd,
}) => {
  return (
    <section
      id="drop-collection"
      data-home-section="collection"
      className="w-full scroll-mt-14 bg-[#F4F3EF]"
    >
      {/* Edge-to-Edge Section Header connecting directly into Hero above & Product Grid below */}
      <div className="sticky top-14 z-30 w-full bg-[#F4F3EF]/95 backdrop-blur-md border-y border-[#D4D2CA]">
        <div className="w-full px-4 py-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-4xl font-black uppercase tracking-[-0.035em] text-[#111111] leading-none">
              {dropLabel}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Drop 01 category filters"
            className="flex flex-wrap items-center gap-1.5"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === tab.id}
                onClick={() => onCategoryChange(tab.id)}
                className={`min-h-[40px] font-mono text-[11px] font-bold uppercase tracking-[0.06em] px-4 py-2 border-0 rounded-none cursor-pointer transition-colors whitespace-nowrap ${
                  activeCategory === tab.id
                    ? 'bg-[#0E0E0E] text-[#F4F3EF]'
                    : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Zero-Gap Full-Bleed Architectural Product Grid */}
      <div className="w-full">
        {visibleFamilies.length === 0 ? (
          <div className="w-full py-16 px-4 text-center border-b border-[#D4D2CA]">
            <p className="font-mono text-xs uppercase tracking-widest text-[#6E6D68]">
              NO PRODUCTS IN THIS CATEGORY FOR {dropLabel}
            </p>
          </div>
        ) : (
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
        )}

        {/* Genuine Progressive Loading Sentinel */}
        <div ref={sentinelRef} className={hasMore ? 'py-6 flex justify-center border-b border-[#D4D2CA]' : 'h-0'}>
          {hasMore && (
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6E6D68] border border-[#D4D2CA] bg-[#EAE8E1]/60 px-4 py-2">
              SCROLLING TO LOAD MORE ({visibleFamilies.length} / {totalCount})...
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
