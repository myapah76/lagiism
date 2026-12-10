import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DropCollectionDto, DropLookbookItemDto } from '../../../types/api';
import { Product, SizeOption } from '../../../types/store';
import { formatVND } from '../../../utils/storeLogic';
import { ProductCard } from '../../shop/components/ProductCard';

interface CollectionViewProps {
  drops: DropCollectionDto[];
  activeCollectionCode?: string;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: SizeOption) => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  drops,
  activeCollectionCode,
  products,
  onSelectProduct,
  onQuickAdd,
}) => {
  const activeDrops = useMemo(
    () =>
      drops
        .filter((d) => d.active !== false)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [drops]
  );

  const selectedDrop = useMemo(() => {
    if (!activeCollectionCode) return null;
    const target = activeCollectionCode.trim().toLowerCase();
    return activeDrops.find((d) => d.code.trim().toLowerCase() === target) ?? null;
  }, [activeDrops, activeCollectionCode]);

  const collectionProducts = useMemo(() => {
    if (!selectedDrop) return [];
    const code = selectedDrop.code.trim().toLowerCase();
    return products.filter((p) => (p.dropCode || '').trim().toLowerCase() === code);
  }, [products, selectedDrop]);

  const lookbookItems: DropLookbookItemDto[] = useMemo(() => {
    if (!selectedDrop?.lookbookImages) return [];
    return selectedDrop.lookbookImages.filter((item) => Boolean(item?.imageUrl?.trim()));
  }, [selectedDrop]);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, SizeOption>>({});

  useEffect(() => {
    setLightboxIdx(null);
  }, [activeCollectionCode]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + lookbookItems.length) % lookbookItems.length
        );
      }
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % lookbookItems.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx, lookbookItems.length]);

  const resolveTaggedProducts = (look: DropLookbookItemDto): Product[] => {
    if (!look.productSlugs || look.productSlugs.length === 0) return [];
    const slugSet = new Set(look.productSlugs.map((s) => s.trim().toLowerCase()));
    return products.filter((p) => slugSet.has(p.id.trim().toLowerCase()));
  };

  // 1. COLLECTIONS INDEX VIEW (/collections)
  if (!activeCollectionCode) {
    return (
      <div className="w-full pt-14 bg-[#F4F3EF] text-[#111111]">
        <div className="w-full px-6 md:px-10 py-10 md:py-14 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-[#555555]">
              LAGIISM ARCHIVE // LOOKBOOK
            </p>
            <h1 className="text-3xl md:text-5xl font-normal uppercase tracking-[0.08em] text-[#111111] mt-1">
              COLLECTIONS
            </h1>
          </div>
          <p className="font-mono text-[11px] font-normal uppercase tracking-[0.1em] text-[#555555]">
            {activeDrops.length} {activeDrops.length === 1 ? 'COLLECTION' : 'COLLECTIONS'}
          </p>
        </div>

        {activeDrops.length === 0 ? (
          <div className="px-6 py-24 text-center font-mono text-xs font-normal uppercase tracking-[0.12em] text-[#555555]">
            NO COLLECTIONS PUBLISHED YET.
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3 px-3 pb-16">
            {activeDrops.map((drop) => {
              const dropCode = drop.code.trim().toLowerCase();
              const dropProds = products.filter(
                (p) => (p.dropCode || '').trim().toLowerCase() === dropCode
              );
              const coverImage =
                drop.lookbookImages?.[0]?.imageUrl || dropProds[0]?.image || '';

              return (
                <Link
                  key={drop.id}
                  to={`/collections/${encodeURIComponent(drop.code)}`}
                  onClick={() => window.scrollTo({ top: 0 })}
                  className="group relative block w-full aspect-[4/5] overflow-hidden bg-[#1C1B1B]"
                >
                  {coverImage && (
                    <img
                      src={coverImage}
                      alt={drop.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex flex-col justify-end p-6 md:p-8 text-white">
                    {drop.subtitle && (
                      <p className="font-mono text-[10px] font-normal uppercase tracking-[0.14em] text-white/80">
                        {drop.subtitle}
                      </p>
                    )}
                    <h2 className="text-2xl md:text-3xl font-normal uppercase tracking-[0.1em] mt-1">
                      {drop.name}
                    </h2>
                    <p className="font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-white/75 mt-2">
                      {drop.lookbookImages?.length || 0} LOOKS · {dropProds.length} PIECES
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Collection not found
  if (!selectedDrop) {
    return (
      <div className="min-h-[60vh] pt-28 pb-20 px-6 flex flex-col items-center justify-center text-center gap-4 bg-[#F4F3EF]">
        <p className="font-mono text-xs font-normal uppercase tracking-[0.12em] text-[#555555]">
          COLLECTION NOT FOUND OR LOADING...
        </p>
        <Link
          to="/collections"
          className="bg-white px-6 py-3 font-mono text-xs font-normal uppercase tracking-[0.1em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
        >
          VIEW ALL COLLECTIONS
        </Link>
      </div>
    );
  }

  const activeLightboxLook = lightboxIdx !== null ? lookbookItems[lightboxIdx] : null;
  const activeLightboxProducts = activeLightboxLook
    ? resolveTaggedProducts(activeLightboxLook)
    : [];

  // 2. COLLECTION EDITORIAL PAGE (/collections/:collectionCode)
  return (
    <div className="w-full pt-14 bg-[#F4F3EF] text-[#111111]">
      {/* Minimal Editorial Header Strip */}
      <header className="w-full px-6 md:px-10 py-10 md:py-14 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-3 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-[#555555]">
            <Link to="/collections" className="hover:text-[#111111] transition-colors">
              COLLECTIONS
            </Link>
            <span>/</span>
            <span>{selectedDrop.subtitle || 'LOOKBOOK'}</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-normal uppercase tracking-[0.08em] text-[#111111]">
            {selectedDrop.name}
          </h1>
          {selectedDrop.description && (
            <p className="text-[15px] font-normal leading-relaxed text-[#444444] pt-1 whitespace-pre-line">
              {selectedDrop.description}
            </p>
          )}
        </div>

        {collectionProducts.length > 0 && (
          <a
            href="#collection-pieces"
            className="inline-flex items-center gap-2 self-start md:self-end bg-white px-6 py-3 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
          >
            <span>SHOP PIECES ({collectionProducts.length})</span>
            <ArrowDown size={13} aria-hidden="true" />
          </a>
        )}
      </header>

      {/* ACT 1: Pure Full-Bleed Editorial Lookbook Gallery */}
      {lookbookItems.length > 0 && (
        <section aria-label={`${selectedDrop.name} Lookbook`} className="w-full">
          <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-3 px-3">
            {lookbookItems.map((look, idx) => {
              // Rhythmic high-fashion layout: every 3rd look (0, 3, 6...) is full-width; pairs in between are 50/50
              const isFullWidth = idx % 3 === 0;
              const taggedProducts = resolveTaggedProducts(look);

              return (
                <div
                  key={`${look.imageUrl}-${idx}`}
                  onClick={() => setLightboxIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLightboxIdx(idx);
                    }
                  }}
                  className={`group relative w-full overflow-hidden bg-[#EAE8E1] cursor-pointer ${
                    isFullWidth
                      ? 'md:col-span-12 aspect-[4/5] md:aspect-[16/10]'
                      : 'md:col-span-6 aspect-[4/5]'
                  }`}
                >
                  <img
                    src={look.imageUrl}
                    alt={`${selectedDrop.name} — Look ${String(idx + 1).padStart(2, '0')}`}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center block transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />

                  {/* Subtle Look Index */}
                  <span className="absolute top-3 left-3 bg-[#0E0E0E]/70 text-[#F4F3EF] px-2.5 py-1 font-mono text-[10px] font-normal uppercase tracking-[0.12em]">
                    LOOK {String(idx + 1).padStart(2, '0')}
                  </span>

                  {/* Subtle Shop This Look Trigger (when products are tagged) */}
                  {taggedProducts.length > 0 && (
                    <span className="absolute bottom-3 right-3 bg-white/95 text-[#111111] px-3.5 py-2 font-mono text-[10px] font-normal uppercase tracking-[0.12em] group-hover:bg-[#111111] group-hover:text-white transition-colors">
                      SHOP THIS LOOK ({taggedProducts.length})
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ACT 2: Shop The Collection — Clean 4-Column Product Grid */}
      {collectionProducts.length > 0 && (
        <section
          id="collection-pieces"
          aria-label={`Shop ${selectedDrop.name}`}
          className="w-full pt-16 pb-20 scroll-mt-16"
        >
          <div className="w-full px-6 md:px-10 pb-6 flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-[#555555]">
                SHOP THE COLLECTION
              </p>
              <h2 className="text-2xl md:text-3xl font-normal uppercase tracking-[0.08em] text-[#111111] mt-1">
                {selectedDrop.name} PIECES ({collectionProducts.length})
              </h2>
            </div>
          </div>

          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 px-3">
            {collectionProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelectProduct={onSelectProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Look Lightbox + Shop This Look Side Panel */}
      {lightboxIdx !== null && activeLightboxLook && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 md:p-6"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null);
          }}
        >
          <div className="relative bg-[#F4F3EF] w-full max-w-6xl max-h-[92vh] grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* Close & Prev/Next Controls */}
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close lookbook"
              className="absolute top-3 right-3 z-20 w-9 h-9 bg-white text-[#111111] hover:bg-[#111111] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={16} />
            </button>

            {/* Left: Full Model Photo */}
            <div
              className={`relative bg-[#111111] flex items-center justify-center max-h-[60vh] lg:max-h-[92vh] ${
                activeLightboxProducts.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <img
                src={activeLightboxLook.imageUrl}
                alt={`${selectedDrop.name} Look ${lightboxIdx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[60vh] lg:max-h-[92vh] object-contain"
              />

              {lookbookItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + lookbookItems.length) % lookbookItems.length
                      )
                    }
                    aria-label="Previous look"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 text-[#111111] hover:bg-[#111111] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % lookbookItems.length)}
                    aria-label="Next look"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-white/90 text-[#111111] hover:bg-[#111111] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 left-3 bg-black/75 text-white px-2.5 py-1 font-mono text-[10px] font-normal uppercase tracking-[0.12em]">
                LOOK {String(lightboxIdx + 1).padStart(2, '0')} /{' '}
                {String(lookbookItems.length).padStart(2, '0')}
              </span>
            </div>

            {/* Right: Tagged Worn Products ("Shop This Look") */}
            {activeLightboxProducts.length > 0 && (
              <div className="lg:col-span-5 p-6 overflow-y-auto max-h-[32vh] lg:max-h-[92vh] flex flex-col gap-5 bg-[#F4F3EF]">
                <div className="pr-8">
                  <p className="font-mono text-[10px] font-normal uppercase tracking-[0.14em] text-[#555555]">
                    {selectedDrop.name} // LOOK {String(lightboxIdx + 1).padStart(2, '0')}
                  </p>
                  <h3 className="text-lg font-normal uppercase tracking-[0.08em] text-[#111111] mt-1">
                    SHOP THIS LOOK
                  </h3>
                </div>

                <div className="flex flex-col gap-4">
                  {activeLightboxProducts.map((prod) => {
                    const activeSize =
                      selectedSizes[prod.id] ||
                      (prod.sizes.includes('2') ? '2' : prod.sizes[0] || '2');
                    return (
                      <div key={prod.id} className="bg-white p-4 flex gap-4 items-start">
                        <button
                          type="button"
                          onClick={() => {
                            setLightboxIdx(null);
                            onSelectProduct(prod);
                          }}
                          className="w-20 aspect-[3/4] bg-[#EAE8E1] shrink-0 overflow-hidden cursor-pointer border-0 p-0"
                        >
                          <img
                            src={prod.image}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setLightboxIdx(null);
                                onSelectProduct(prod);
                              }}
                              className="text-left text-xs font-normal uppercase tracking-[0.06em] text-[#111111] hover:underline cursor-pointer bg-transparent border-0 p-0"
                            >
                              {prod.name}
                            </button>
                            <p className="font-mono text-[11px] font-normal text-[#555555] mt-0.5">
                              {formatVND(prod.priceVnd)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {prod.sizes.map((size) => (
                              <button
                                key={size}
                                type="button"
                                onClick={() =>
                                  setSelectedSizes((prev) => ({ ...prev, [prod.id]: size }))
                                }
                                className={`w-7 h-7 font-mono text-[10px] font-normal uppercase cursor-pointer transition-colors ${
                                  activeSize === size
                                    ? 'bg-[#111111] text-white'
                                    : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1]'
                                }`}
                              >
                                {size}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            disabled={Boolean(prod.outOfStock)}
                            onClick={() => {
                              if (!prod.outOfStock) {
                                onQuickAdd(prod, activeSize);
                                setLightboxIdx(null);
                              }
                            }}
                            className="w-full bg-[#111111] text-white py-2 font-mono text-[10px] font-normal uppercase tracking-[0.1em] hover:bg-[#333333] disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            {prod.outOfStock ? 'OUT OF STOCK' : `ADD SIZE ${activeSize} TO BAG`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
