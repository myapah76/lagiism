import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';
import { Header } from '../../../components/common/Header';
import { AboutView } from '../../about/components/AboutView';
import { AuthModal } from '../../auth/components/AuthModal';
import { BagDrawer } from '../../bag/components/BagDrawer';
import { ProfilePage } from '../../profile/pages/ProfilePage';
import { ProductDetailView } from '../../shop/components/ProductDetailView';
import { ShopAllView } from '../../shop/components/ShopAllView';
import { ShopTheSet } from '../../shop/components/ShopTheSet';
import { HomeHero } from '../components/HomeHero';
import { HomeDropCollection } from '../components/HomeDropCollection';
import { HomeEditorialFilm } from '../components/HomeEditorialFilm';
import { HomeCategoryArchive } from '../components/HomeCategoryArchive';
import { useHomeScrollAnimations } from '../hooks/useHomeScrollAnimations';
import { BRAND_INFO, CATEGORY_STRIP, PRODUCTS } from '../../../data/catalog';
import { useInfiniteScroll } from '../../../hooks/useInfiniteScroll';
import { catalogService } from '../../../services/catalog.service';
import { cmsService } from '../../../services/cms.service';
import { getAccessToken } from '../../../lib/axios';
import { useAuthStore } from '../../../stores/auth.store';
import { useUiStore } from '../../../stores/ui.store';
import { DropCollectionDto, HomepageAggregateDto, ProductDto } from '../../../types/api';
import {
  ActiveView,
  BagItem,
  DropFilterCategory,
  Product,
  ProductCategory,
  SetInclusionMode,
  ShopAllCategory,
  SizeOption,
} from '../../../types/store';
import { loadPersistedBag, savePersistedBag } from '../../../utils/bagStorage';
import {
  cacheSingleProduct,
  getCachedProduct,
  refreshProductInBackground,
  seedProductCache,
} from '../../../utils/productCache';
import { readInitialStorefrontData } from '../../../utils/initialData';
import {
  addItemToBag,
  addSetSelectionToBag,
  calculateBagCount,
  filterDropProducts,
  removeBagItem,
  updateBagItemQuantity,
} from '../../../utils/storeLogic';

const DROP_TABS: { id: DropFilterCategory; label: string }[] = [
  { id: 'ALL', label: 'ALL' },
  { id: 'TEES', label: 'TEES' },
  { id: 'DENIM', label: 'DENIM' },
  { id: 'OUTERWEAR', label: 'OUTERWEAR' },
];

const VALID_SHOP_CATEGORIES: ShopAllCategory[] = [
  'ALL',
  'TEES',
  'DENIM',
  'OUTERWEAR',
  'ACCESSORIES',
];

const VALID_DROP_CATEGORIES: DropFilterCategory[] = [
  'ALL',
  'TEES',
  'DENIM',
  'OUTERWEAR',
];

type SortOrder = 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC';

function parseShopCategory(slug?: string | null): ShopAllCategory {
  if (!slug) return 'ALL';
  const upper = slug.trim().toUpperCase();
  if (upper === 'T-SHIRTS' || upper === 'TSHIRTS' || upper === 'TEES') return 'TEES';
  if (upper === 'JEANS' || upper === 'DENIM') return 'DENIM';
  if (upper === 'OUTERWEARS' || upper === 'OUTERWEAR') return 'OUTERWEAR';
  return VALID_SHOP_CATEGORIES.includes(upper as ShopAllCategory)
    ? (upper as ShopAllCategory)
    : 'ALL';
}

function parseDropCategory(param: string | null): DropFilterCategory {
  if (!param) return 'ALL';
  const upper = param.toUpperCase() as DropFilterCategory;
  return VALID_DROP_CATEGORIES.includes(upper) ? upper : 'ALL';
}

function parseSortOrder(param: string | null): SortOrder {
  if (param === 'price-asc' || param === 'PRICE_ASC') return 'PRICE_ASC';
  if (param === 'price-desc' || param === 'PRICE_DESC') return 'PRICE_DESC';
  return 'FEATURED';
}

function toSortParam(sort: SortOrder): string | null {
  if (sort === 'PRICE_ASC') return 'price-asc';
  if (sort === 'PRICE_DESC') return 'price-desc';
  return null;
}

function mapProductDto(dto: ProductDto): Product {
  const validCategory = (
    ['TEES', 'DENIM', 'OUTERWEAR', 'ACCESSORIES'].includes(dto.categoryCode)
      ? dto.categoryCode
      : 'TEES'
  ) as ProductCategory;
  const validSlot = (
    ['TOP', 'BOTTOM', 'NONE'].includes(dto.setSlot) ? dto.setSlot : 'NONE'
  ) as 'TOP' | 'BOTTOM' | 'NONE';
  const validSizes = (dto.sizes || ['S', 'M', 'L', 'XL']).filter((s): s is SizeOption =>
    ['S', 'M', 'L', 'XL'].includes(s)
  );

  return {
    id: dto.slug,
    name: dto.name,
    nameVi: dto.nameVi || dto.name,
    priceVnd: dto.priceVnd,
    category: validCategory,
    setSlot: validSlot,
    colorName: dto.colorName,
    colorHex: dto.colorHex,
    sizes: validSizes.length > 0 ? validSizes : ['S', 'M', 'L', 'XL'],
    image: dto.imageUrl,
    secondaryImage: dto.secondaryImageUrl || dto.imageUrl,
    galleryImages: dto.galleryImages || [],
    glbModelSlot: dto.glbModelSlot || '',
    description: dto.description || '',
    outOfStock: Boolean(dto.outOfStock),
    dropCode: dto.dropCode ?? null,
    specs: {
      sku: dto.sku,
      gsm: dto.gsm || '',
      fabric: dto.fabric || '',
      fit: dto.fit || '',
      origin: dto.origin || '',
      coordinates: dto.coordinates || BRAND_INFO.coordinates,
    },
  };
}

export function StorefrontApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { categorySlug, slug: productSlug } = useParams<{
    categorySlug?: string;
    slug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialData = useMemo(() => readInitialStorefrontData(), []);
  const [products, setProducts] = useState<Product[]>(() =>
    initialData?.products && initialData.products.length > 0
      ? initialData.products.map(mapProductDto)
      : PRODUCTS
  );
  const [homepage, setHomepage] = useState<HomepageAggregateDto | null>(
    () => initialData?.homepage ?? null
  );
  const [newArrivalDrops, setNewArrivalDrops] = useState<DropCollectionDto[]>([]);
  const [bag, setBag] = useState<BagItem[]>(() => loadPersistedBag());
  const { isBagOpen, setBagOpen } = useUiStore();

  useEffect(() => {
    seedProductCache(products);
  }, [products]);

  useEffect(() => {
    savePersistedBag(bag);
  }, [bag]);
  const { initialized: authInitialized, checkSession } = useAuthStore();

  useEffect(() => {
    if (!authInitialized && getAccessToken()) {
      checkSession();
    }
  }, [authInitialized, checkSession]);

  useEffect(() => {
    let active = true;
    catalogService
      .listPublicNewArrivals()
      .then((drops) => {
        if (active && Array.isArray(drops)) {
          setNewArrivalDrops(drops);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    // Skip client-side /api/public/* JSON fetches when already hydrated from server-injected HTML
    const needsHomepage = !initialData?.homepage;
    const needsProducts = !initialData?.products || initialData.products.length === 0;
    if (!needsHomepage && !needsProducts) {
      return;
    }
    let active = true;
    Promise.allSettled([
      needsHomepage ? cmsService.getPublicHomepage() : Promise.resolve(null),
      needsProducts ? catalogService.listPublicProducts() : Promise.resolve(null),
    ]).then(([cmsRes, prodRes]) => {
      if (!active) return;
      if (needsHomepage && cmsRes.status === 'fulfilled' && cmsRes.value) {
        setHomepage(cmsRes.value);
      }
      if (needsProducts && prodRes.status === 'fulfilled' && prodRes.value && prodRes.value.length > 0) {
        setProducts(prodRes.value.map(mapProductDto));
      }
    });
    return () => {
      active = false;
    };
  }, [initialData]);

  // Derive activeView & filter state directly from URL path + query params
  const activeView: ActiveView = useMemo(() => {
    if (location.pathname.startsWith('/shop')) return 'SHOP_ALL';
    if (location.pathname.startsWith('/product/')) return 'PRODUCT_DETAIL';
    if (location.pathname === '/about') return 'ABOUT';
    if (location.pathname.startsWith('/profile')) return 'PROFILE';
    return 'HOME';
  }, [location.pathname]);

  const shopAllCategory = parseShopCategory(
    categorySlug || searchParams.get('category')
  );
  const activeCollection = (searchParams.get('collection') || '').trim().toLowerCase();
  const dropCategory = parseDropCategory(searchParams.get('drop'));
  const searchQuery = searchParams.get('q') || '';
  const sortOrder = parseSortOrder(searchParams.get('sort'));

  const shopFilteredProducts = useMemo(() => {
    if (!activeCollection) return products;
    if (activeCollection === 'new-arrivals') {
      const codes = new Set(newArrivalDrops.map((d) => d.code.toLowerCase()));
      if (codes.size === 0) return [];
      return products.filter((p) => p.dropCode && codes.has(p.dropCode.toLowerCase()));
    }
    return products.filter(
      (p) => (p.dropCode || '').toLowerCase() === activeCollection
    );
  }, [products, activeCollection, newArrivalDrops]);

  const activeCollectionLabel = useMemo(() => {
    if (!activeCollection) return null;
    if (activeCollection === 'new-arrivals') return 'NEW ARRIVALS';
    const found = newArrivalDrops.find((d) => d.code.toLowerCase() === activeCollection);
    return found ? found.name : activeCollection.toUpperCase();
  }, [activeCollection, newArrivalDrops]);

  const handleClearCollection = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('collection');
    setSearchParams(next);
  };

  const selectedProduct = useMemo(() => {
    if (productSlug) {
      return (
        getCachedProduct(productSlug) ||
        products.find((p) => p.id.toLowerCase() === productSlug.toLowerCase()) ||
        products[0]
      );
    }
    return products[0];
  }, [productSlug, products]);

  // Silently refresh live inventory for the viewed product in the background (60s stale-while-revalidate)
  useEffect(() => {
    if (activeView !== 'PRODUCT_DETAIL' || !productSlug) return;
    let active = true;
    refreshProductInBackground(productSlug).then((freshDto) => {
      if (!active || !freshDto) return;
      const mapped = mapProductDto(freshDto);
      cacheSingleProduct(mapped);
      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.id.toLowerCase() === mapped.id.toLowerCase());
        if (idx === -1) return [...prev, mapped];
        const next = [...prev];
        next[idx] = mapped;
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [activeView, productSlug]);

  const bagCount = calculateBagCount(bag);
  const primaryNewArrival = newArrivalDrops[0] || null;

  const homeCollectionProducts = useMemo(() => {
    if (newArrivalDrops.length === 0) return products;
    const codes = new Set(newArrivalDrops.map((d) => d.code.toLowerCase()));
    return products.filter((p) => p.dropCode && codes.has(p.dropCode.toLowerCase()));
  }, [products, newArrivalDrops]);

  const dropProducts = filterDropProducts(homeCollectionProducts, dropCategory);
  const {
    visibleCount: dropVisibleCount,
    hasMore: dropHasMore,
    sentinelRef: dropSentinelRef,
  } = useInfiniteScroll({
    totalItems: dropProducts.length,
    batchSize: 4,
    resetKey: `${dropCategory}|${newArrivalDrops.map((d) => d.code).join(',')}`,
  });
  const visibleDropProducts = dropProducts.slice(0, dropVisibleCount);

  const rawHeroHeadline = homepage?.hero?.headline?.trim() || '';
  const heroHeadline =
    primaryNewArrival && (!rawHeroHeadline || rawHeroHeadline.toUpperCase() === 'LAGIISM // DROP 01')
      ? `LAGIISM // ${primaryNewArrival.name.toUpperCase()}`
      : rawHeroHeadline || 'LAGIISM // DROP 01';

  const heroSubheadline =
    homepage?.hero?.subheadline || `${BRAND_INFO.established} | ${BRAND_INFO.locations}`;
  const cmsHeroImage = homepage?.hero?.imageUrl;
  const heroImage =
    cmsHeroImage && cmsHeroImage !== '/src/assets/images/hero_campaign_lagi_1795607741441.jpg'
      ? cmsHeroImage
      : BRAND_INFO.heroImage;

  const rawPrimaryCta = homepage?.hero?.primaryCtaLabel?.trim() || '';
  const primaryCta =
    primaryNewArrival && (!rawPrimaryCta || rawPrimaryCta.toUpperCase() === 'EXPLORE DROP 01')
      ? `EXPLORE ${primaryNewArrival.name.toUpperCase()}`
      : rawPrimaryCta || 'EXPLORE DROP 01';

  const secondaryCta = homepage?.hero?.secondaryCtaLabel || 'SHOP THE SET';
  const dropLabel = useMemo(() => {
    if (newArrivalDrops.length === 1 && primaryNewArrival) {
      return `${primaryNewArrival.name.toUpperCase()} // ${(
        primaryNewArrival.subtitle || 'NEW COLLECTION'
      ).toUpperCase()}`;
    }
    if (newArrivalDrops.length > 1) {
      return `${newArrivalDrops.map((d) => d.name.toUpperCase()).join(' · ')} // NEW ARRIVALS`;
    }
    return homepage?.settings?.drop_label || BRAND_INFO.dropLabel;
  }, [newArrivalDrops, primaryNewArrival, homepage?.settings?.drop_label]);
  const coordinates = homepage?.settings?.brand_coordinates || BRAND_INFO.coordinates;
  const originStorySection = homepage?.sections?.find((s) => s.sectionKey === 'origin-story');
  const showEditorialFilm = homepage?.settings?.show_editorial_film !== 'false';
  const showCategoryArchive = homepage?.settings?.show_category_archive !== 'false';
  const showShopTheSet = homepage?.settings?.show_shop_the_set !== 'false';

  const buildShopUrl = (
    category: ShopAllCategory,
    q: string,
    sort: SortOrder
  ): string => {
    const base = category === 'ALL' ? '/shop' : `/shop/${category.toLowerCase()}`;
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    const sortParam = toSortParam(sort);
    if (sortParam) params.set('sort', sortParam);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const handleNavigate = (view: ActiveView, anchor?: string) => {
    if (view === 'HOME') {
      const target = anchor ? `/#${anchor}` : '/';
      navigate(target);
      if (anchor) {
        window.setTimeout(() => {
          const el = document.getElementById(anchor);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (view === 'SHOP_ALL') {
      navigate(buildShopUrl(shopAllCategory, searchQuery, sortOrder));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (view === 'ABOUT') {
      navigate('/about');
      window.scrollTo({ top: 0 });
      return;
    }

    if (view === 'PROFILE') {
      navigate(anchor === 'history' ? '/profile?tab=history' : '/profile');
      window.scrollTo({ top: 0 });
      return;
    }

    if (view === 'PRODUCT_DETAIL') {
      navigate(`/product/${selectedProduct.id}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDropCategoryChange = (cat: DropFilterCategory) => {
    const next = new URLSearchParams(searchParams);
    if (cat === 'ALL') {
      next.delete('drop');
    } else {
      next.set('drop', cat.toLowerCase());
    }
    setSearchParams(next, { replace: false });
  };

  const handleShopCategoryChange = (cat: ShopAllCategory) => {
    navigate(buildShopUrl(cat, searchQuery, sortOrder));
  };

  const handleSearchChange = (q: string) => {
    const next = new URLSearchParams(searchParams);
    if (q) {
      next.set('q', q);
    } else {
      next.delete('q');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSortChange = (sort: SortOrder) => {
    navigate(buildShopUrl(shopAllCategory, searchQuery, sort));
  };

  const handleSelectProduct = (product: Product) => {
    cacheSingleProduct(product);
    navigate(`/product/${encodeURIComponent(product.id)}`);
    window.scrollTo({ top: 0 });
  };

  const handleQuickAdd = (product: Product, size: SizeOption) => {
    if (product.outOfStock) return;
    setBag((prev) => addItemToBag(prev, product, size));
    setBagOpen(true);
  };

  const handleBuyNow = (product: Product, size: SizeOption) => {
    if (product.outOfStock) return;
    const nextBag = addItemToBag(bag, product, size);
    setBag(nextBag);
    savePersistedBag(nextBag);
    setBagOpen(false);
    navigate('/checkout');
    window.scrollTo({ top: 0 });
  };

  const handleProceedToCheckout = () => {
    savePersistedBag(bag);
    setBagOpen(false);
    navigate('/checkout');
    window.scrollTo({ top: 0 });
  };

  const handleAddSetToBag = (payload: {
    topProduct?: Product;
    bottomProduct?: Product;
    topSize: SizeOption;
    bottomSize: SizeOption;
    inclusionMode: SetInclusionMode;
    setCode?: string;
  }) => {
    setBag((prev) => addSetSelectionToBag(prev, payload));
    setBagOpen(true);
  };

  const handleSelectCategoryStrip = (category: ProductCategory) => {
    navigate(`/shop/${category.toLowerCase()}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const homeRootRef = useRef<HTMLDivElement | null>(null);

  useHomeScrollAnimations({
    rootRef: homeRootRef,
    activeView,
    dropCategory,
    visibleProductCount: visibleDropProducts.length,
    totalProductCount: products.length,
  });

  return (
    <div ref={homeRootRef} className="min-h-screen flex flex-col bg-[#F4F3EF] text-[#111111]">
      <Header
        activeView={activeView}
        bagCount={bagCount}
        searchQuery={searchQuery}
        products={products}
        newArrivalDrops={newArrivalDrops}
        onNavigate={handleNavigate}
        onOpenBag={() => setBagOpen(true)}
        onSearchChange={handleSearchChange}
        onSelectProduct={handleSelectProduct}
      />

      <main className="flex-1 bg-[#F4F3EF]">
        {activeView === 'HOME' && (
          <>
            <HomeHero
              heroImage={heroImage}
              heroHeadline={heroHeadline}
              heroSubheadline={heroSubheadline}
              coordinates={coordinates}
              primaryCta={primaryCta}
              onNavigate={handleNavigate}
            />

            <HomeDropCollection
              dropLabel={dropLabel}
              coordinates={coordinates}
              tabs={DROP_TABS}
              activeCategory={dropCategory}
              visibleProducts={visibleDropProducts}
              totalCount={dropProducts.length}
              hasMore={dropHasMore}
              sentinelRef={dropSentinelRef}
              onCategoryChange={handleDropCategoryChange}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={handleQuickAdd}
            />

            {showEditorialFilm && (
              <HomeEditorialFilm
                imageUrl={originStorySection?.imageUrl || undefined}
                eyebrow={originStorySection?.subtitle || undefined}
                title={originStorySection?.title || undefined}
                content={originStorySection?.content || undefined}
                onNavigate={handleNavigate}
              />
            )}

            {showCategoryArchive && (
              <HomeCategoryArchive
                categories={CATEGORY_STRIP}
                onSelectCategory={handleSelectCategoryStrip}
                onViewFullArchive={() => {
                  navigate('/shop');
                  window.scrollTo({ top: 0 });
                }}
              />
            )}

            {showShopTheSet && (
              <ShopTheSet
                products={products}
                onAddSetToBag={handleAddSetToBag}
                onSelectProduct={handleSelectProduct}
              />
            )}
          </>
        )}

        {activeView === 'SHOP_ALL' && (
          <ShopAllView
            products={shopFilteredProducts}
            selectedCategory={shopAllCategory}
            activeCollectionLabel={activeCollectionLabel}
            onClearCollection={handleClearCollection}
            searchQuery={searchQuery}
            sortOrder={sortOrder}
            onCategoryChange={handleShopCategoryChange}
            onSearchChange={handleSearchChange}
            onSortChange={handleSortChange}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'PRODUCT_DETAIL' && (
          <ProductDetailView
            product={selectedProduct}
            colorVariants={products.filter(
              (p) =>
                p.name.trim().toLowerCase() ===
                selectedProduct.name.trim().toLowerCase()
            )}
            relatedProducts={products.filter(
              (p) =>
                p.id !== selectedProduct.id &&
                p.name.trim().toLowerCase() !==
                  selectedProduct.name.trim().toLowerCase()
            )}
            onBack={() =>
              window.history.length > 1 ? navigate(-1) : navigate('/shop')
            }
            onAddToBag={handleQuickAdd}
            onBuyNow={handleBuyNow}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {activeView === 'ABOUT' && <AboutView onNavigate={handleNavigate} />}

        {activeView === 'PROFILE' && <ProfilePage />}
      </main>

      <Footer onNavigate={handleNavigate} />

      <BagDrawer
        isOpen={isBagOpen}
        items={bag}
        onClose={() => setBagOpen(false)}
        onUpdateQty={(key, delta) =>
          setBag((prev) => updateBagItemQuantity(prev, key, delta))
        }
        onRemoveItem={(key) => setBag((prev) => removeBagItem(prev, key))}
        onClearBag={() => setBag([])}
        onProceedToCheckout={handleProceedToCheckout}
      />

      <AuthModal />
    </div>
  );
}
