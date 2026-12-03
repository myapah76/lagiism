import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CategoryStripItem, ProductCategory } from '../../../types/store';

interface HomeCategoryArchiveProps {
  categories: CategoryStripItem[];
  onSelectCategory: (category: ProductCategory) => void;
  onViewFullArchive: () => void;
}

/**
 * SECTION 04 — ARCHIVE BY CATEGORY
 * Full-bleed uniform 4-column architectural grid with identical card proportions.
 */
export const HomeCategoryArchive: React.FC<HomeCategoryArchiveProps> = ({
  categories,
  onSelectCategory,
  onViewFullArchive,
}) => {
  return (
    <section
      data-home-section="category-archive"
      className="w-full bg-[#F4F3EF]"
    >
      <div className="w-full px-4 py-4 border-b border-[#D4D2CA] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl md:text-4xl font-black uppercase tracking-[-0.035em] text-[#111111]">
            ARCHIVE BY CATEGORY
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewFullArchive}
          className="min-h-[44px] inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#111111] hover:text-[#9E3E24] underline decoration-[#9E3E24] underline-offset-4 cursor-pointer self-start sm:self-auto"
        >
          <span>VIEW FULL ARCHIVE</span>
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="w-full grid grid-cols-2 lg:grid-cols-4 gap-0 border-l border-[#D4D2CA]">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-category-card
            onClick={() => onSelectCategory(cat.id)}
            className="group border-r border-b border-[#D4D2CA] bg-[#EAE8E1] text-left cursor-pointer transition-colors flex flex-col overflow-hidden"
          >
            <div className="aspect-[3/4] w-full bg-[#EAE8E1] overflow-hidden">
              <img
                src={cat.image}
                alt={cat.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>

            <div className="px-4 py-3.5 bg-[#F4F3EF] border-t border-[#D4D2CA] group-hover:bg-[#0E0E0E] group-hover:text-[#F4F3EF] transition-colors flex items-center justify-between gap-3">
              <div className="text-sm md:text-base font-black uppercase tracking-[-0.025em] truncate">
                {cat.title}
              </div>
              <ArrowUpRight
                className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
