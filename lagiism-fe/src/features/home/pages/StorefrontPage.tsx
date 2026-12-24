import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';
import { Header } from '../../../components/common/Header';
import {
  InstagramOrderModal,
  InstagramOrderModalState,
} from '../../../components/common/InstagramOrderModal';
import { StorefrontToast, StorefrontToastState } from '../../../components/common/StorefrontToast';
import { AboutView } from '../../about/components/AboutView';
import { AuthModal } from '../../auth/components/AuthModal';
import { BagDrawer } from '../../bag/components/BagDrawer';
import { CollectionView } from '../../collections/components/CollectionView';
import { ProfilePage } from '../../profile/pages/ProfilePage';
import { ProductDetailView } from '../../shop/components/ProductDetailView';
import { ShopAllView } from '../../shop/components/ShopAllView';
import { ShopTheSet } from '../../shop/components/ShopTheSet';
import { HomeHero } from '../components/HomeHero';
import { HomeDropCollection } from '../components/HomeDropCollection';
import { HomeEditorialFilm } from '../components/HomeEditorialFilm';
import { HomeCategoryArchive } from '../components/HomeCategoryArchive';
import { useHomeScrollAnimations } from '../hooks/useHomeScrollAnimations';
import { BRAND_INFO } from '../../../data/catalog';
import { useInfiniteScroll } from '../../../hooks/useInfiniteScroll';
import { useDocumentSeo } from '../../../hooks/useDocumentSeo';
import { catalogService } from '../../../services/catalog.service';
import { cmsService } from '../../../services/cms.service';
import { getAccessToken } from '../../../lib/axios';
import { useAuthStore } from '../../../stores/auth.store';
import { useUiStore } from '../../../stores/ui.store';
import { CategoryDto, DropCollectionDto, HomepageAggregateDto } from '../../../types/api';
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
import { loadPersistedBag, savePersistedBag, syncBagWithCatalog } from '../../../utils/bagStorage';
import {
  copyTextToClipboard,
  formatProductInstagramMessage,
  formatSetInstagramMessage,
  isCheckoutEnabled,
  resolveInstagramDmUrl,
} from '../../../utils/instagramOrder';
import {
  cacheSingleProduct,
  fetchProductDetail,
  getCachedProduct,
  getCachedProductDetail,
  seedProductCache,
} from '../../../utils/productCache';
import { mapProductCardToProduct } from '../../../utils/productMapper';
import { readInitialStorefrontData } from '../../../utils/initialData';
import { parseSizeGuides } from '../../../utils/sizeGuides';
import { getSiblingVariants, groupProductsByFamily } from '../../../utils/productVariants';
import {
  addItemToBag,
  addSetSelectionToBag,
  calculateBagCount,
  filterDropProducts,
  removeBagItem,
  updateBagItemQuantity,
} from '../../../utils/storeLogic';

type SortOrder = 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC';

function parseShopCategory(slug?: string | null): ShopAllCategory {
  if (!slug) return 'ALL';
  const upper = slug.trim().toUpperCase();
  if (!upper || upper === 'ALL') return 'ALL';
  if (upper === 'T-SHIRTS' || upper === 'TSHIRTS') return 'TEES';
  if (upper === 'JEANS') return 'DENIM';
  if (upper === 'OUTERWEARS') return 'OUTERWEAR';
  return upper;
}

function parseDropCategory(param: string | null): DropFilterCategory {
  if (!param) return 'ALL';
  const upper = param.trim().toUpperCase();
  return upper || 'ALL';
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

export function StorefrontApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { categorySlug, collectionCode, slug: productSlug } = useParams<{
    categorySlug?: string;
    collectionCode?: string;
    slug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialData = useMemo(() => readInitialStorefrontData(), []);
  const [products, setProducts] = useState<Product[]>(() =>
    initialData?.products && initialData.products.length > 0
      ? initialData.products.map(mapProductCardToProduct)
      : []
  );
  const [detailBySlug, setDetailBySlug] = useState<Record<string, Product>>({});
  const [homepage, setHomepage] = useState<HomepageAggregateDto | null>(
    () => initialData?.homepage ?? null
  );
  const [newArrivalDrops, setNewArrivalDrops] = useState<DropCollectionDto[]>([]);
  const [publicDrops, setPublicDrops] = useState<DropCollectionDto[]>([]);
  const [publicCategories, setPublicCategories] = useState<CategoryDto[]>([]);
  const [bag, setBag] = useState<BagItem[]>(() => loadPersistedBag());
  const { isBagOpen, setBagOpen } = useUiStore();
  const [toast, setToast] = useState<StorefrontToastState | null>(null);
  const [igOrderModal, setIgOrderModal] = useState<InstagramOrderModalState | null>(null);
  const toastHideTimerRef = useRef<number | null>(null);
  const toastClearTimerRef = useRef<number | null>(null);

  const checkoutEnabled = isCheckoutEnabled(homepage?.settings);

  const showToast = (options: {
    title: string;
    subtitle?: string;
    actionLabel?: string;
    onAction?: () => void;
  }) => {
    if (toastHideTimerRef.current) window.clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);

    const id = Date.now();
    setToast({ id, ...options, visible: true });

    toastHideTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? { ...prev, visible: false } : prev));
      toastClearTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 320);
    }, 2600);
  };

  useEffect(() => {
    if (!checkoutEnabled && isBagOpen) {
      setBagOpen(false);
    }
  }, [checkoutEnabled, isBagOpen, setBagOpen]);

  useEffect(() => {
    return () => {
      if (toastHideTimerRef.current) window.clearTimeout(toastHideTimerRef.current);
      if (toastClearTimerRef.current) window.clearTimeout(toastClearTimerRef.current);
    };
  }, []);

  useEffect(() => {
    seedProductCache(products);
    if (products.length > 0) {
      setBag((prev) => syncBagWithCatalog(prev, products));
    }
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
    Promise.allSettled([
      catalogService.listPublicNewArrivals(),
      catalogService.listPublicDrops(),
      catalogService.listPublicCategories(),
    ]).then(([newArrivalsRes, allDropsRes, catsRes]) => {
      if (!active) return;
      if (newArrivalsRes.status === 'fulfilled' && Array.isArray(newArrivalsRes.value)) {
        setNewArrivalDrops(newArrivalsRes.value);
      }
      if (allDropsRes.status === 'fulfilled' && Array.isArray(allDropsRes.value)) {
        setPublicDrops(allDropsRes.value);
      }
      if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) {
        setPublicCategories(catsRes.value);
      }
    });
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
      if (needsProducts && prodRes.status === 'fulfilled' && Array.isArray(prodRes.value)) {
        setProducts(prodRes.value.map(mapProductCardToProduct));
      }
    });
    return () => {
      active = false;
    };
  }, [initialData]);

  // Derive activeView & filter state directly from URL path + query params
  const activeView: ActiveView = useMemo(() => {
    if (location.pathname.startsWith('/collections')) return 'COLLECTIONS';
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
      const normalized = productSlug.trim().toLowerCase();
      return (
        detailBySlug[normalized] ||
        getCachedProductDetail(productSlug) ||
        getCachedProduct(productSlug) ||
        products.find((p) => p.id.toLowerCase() === normalized) ||
        products[0]
      );
    }
    return products[0];
  }, [productSlug, products, detailBySlug]);

  // Hydrate full ProductDetailResponse from detailCache (zero API call if hover-prefetched),
  // falling back to GET /api/public/catalog/products/:slug only on direct URL entry.
  useEffect(() => {
    if (activeView !== 'PRODUCT_DETAIL' || !productSlug) return;
    const normalized = productSlug.trim().toLowerCase();
    const cachedDetail = getCachedProductDetail(productSlug);
    if (cachedDetail) {
      setDetailBySlug((prev) =>
        prev[normalized] === cachedDetail ? prev : { ...prev, [normalized]: cachedDetail }
      );
      return;
    }

    let active = true;
    fetchProductDetail(productSlug).then((fullProduct) => {
      if (!active || !fullProduct) return;
      setDetailBySlug((prev) => ({ ...prev, [normalized]: fullProduct }));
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
  const dropFamilies = useMemo(
    () =>
      groupProductsByFamily(
        dropProducts,
        (p) => p.specs.sku,
        (p) => p.name
      ),
    [dropProducts]
  );
  const {
    visibleCount: dropVisibleCount,
    hasMore: dropHasMore,
    sentinelRef: dropSentinelRef,
  } = useInfiniteScroll({
    totalItems: dropFamilies.length,
    batchSize: 4,
    resetKey: `${dropCategory}|${newArrivalDrops.map((d) => d.code).join(',')}`,
  });
  const visibleDropFamilies = dropFamilies.slice(0, dropVisibleCount);

  const rawHeroHeadline = homepage?.hero?.headline?.trim() || '';
  const heroHeadline =
    primaryNewArrival && (!rawHeroHeadline || rawHeroHeadline.toUpperCase() === 'LAGIISM // DROP 01')
      ? `LAGIISM // ${primaryNewArrival.name.toUpperCase()}`
      : rawHeroHeadline || 'LAGIISM // DROP 01';

  const heroSubheadline =
    homepage?.hero?.subheadline || `${BRAND_INFO.established} | ${BRAND_INFO.locations}`;
  const cmsHeroImage = homepage?.hero?.imageUrl;
  const heroImage =
    cmsHeroImage &&
    cmsHeroImage !== '/src/assets/images/hero_campaign_lagi_1795607741441.jpg' &&
    cmsHeroImage !== '/images/hero-banner.jpg'
      ? cmsHeroImage
      : '';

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

  const handleSelectColorVariant = (variant: Product) => {
    cacheSingleProduct(variant);
    navigate(`/product/${encodeURIComponent(variant.id)}`, { replace: true });
  };

  const handleQuickAdd = (product: Product, size: SizeOption) => {
    if (product.outOfStock) return;
    if (!checkoutEnabled) {
      const message = formatProductInstagramMessage(product, size);
      const igUrl = resolveInstagramDmUrl(homepage?.settings);
      void copyTextToClipboard(message).then((copied) => {
        setIgOrderModal({ message, igUrl, copied });
      });
      return;
    }
    setBag((prev) => addItemToBag(prev, product, size));
    showToast({
      title: 'ĐÃ THÊM VÀO GIỎ HÀNG',
      subtitle: `${product.name} · SIZE ${size}${product.colorName ? ` · ${product.colorName}` : ''}`,
      actionLabel: 'XEM GIỎ',
      onAction: () => setBagOpen(true),
    });
  };

  const handleBuyNow = (product: Product, size: SizeOption) => {
    if (product.outOfStock) return;
    if (!checkoutEnabled) {
      handleQuickAdd(product, size);
      return;
    }
    const nextBag = addItemToBag(bag, product, size);
    setBag(nextBag);
    savePersistedBag(nextBag);
    setBagOpen(false);
    navigate('/checkout');
    window.scrollTo({ top: 0 });
  };

  const handleProceedToCheckout = () => {
    if (!checkoutEnabled) return;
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
    if (!checkoutEnabled) {
      const message = formatSetInstagramMessage(payload);
      const igUrl = resolveInstagramDmUrl(homepage?.settings);
      void copyTextToClipboard(message).then((copied) => {
        setIgOrderModal({ message, igUrl, copied });
      });
      return;
    }
    setBag((prev) => addSetSelectionToBag(prev, payload));
    showToast({
      title: 'ĐÃ THÊM SET VÀO GIỎ HÀNG',
      subtitle: [payload.topProduct?.name, payload.bottomProduct?.name].filter(Boolean).join(' + '),
      actionLabel: 'XEM GIỎ',
      onAction: () => setBagOpen(true),
    });
  };

  const handleSelectCategoryStrip = (category: ProductCategory) => {
    navigate(`/shop/${category.toLowerCase()}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categoryFilterTabs = useMemo(() => {
    const activeApiCodes = publicCategories
      .filter((c) => c.active !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((c) => ({
        id: c.code.trim().toUpperCase(),
        label: c.code.trim().toUpperCase(),
      }));

    if (activeApiCodes.length > 0) {
      return [{ id: 'ALL', label: 'ALL' }, ...activeApiCodes];
    }

    const fromProducts = Array.from(
      new Set(products.map((p) => p.category.trim().toUpperCase()).filter(Boolean))
    ).map((code) => ({ id: code, label: code }));

    return [{ id: 'ALL', label: 'ALL' }, ...fromProducts];
  }, [publicCategories, products]);

  const sizeGuides = useMemo(
    () => parseSizeGuides(homepage?.settings),
    [homepage?.settings]
  );

  const liveCategories = useMemo(() => {
    const activeApiCategories = publicCategories
      .filter((c) => c.active !== false && c.code?.trim())
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    if (activeApiCategories.length > 0) {
      return activeApiCategories.map((cat) => {
        const code = cat.code.trim().toUpperCase();
        const matchingProducts = products.filter(
          (p) => p.category.trim().toUpperCase() === code
        );
        return {
          id: code,
          title: cat.title?.trim() || code,
          subtitle:
            cat.subtitle?.trim() ||
            `${matchingProducts.length} ${matchingProducts.length === 1 ? 'ITEM' : 'ITEMS'}`,
          image: cat.imageUrl?.trim() || matchingProducts[0]?.image || '',
        };
      });
    }

    const seen = new Map<ProductCategory, Product>();
    for (const p of products) {
      if (!seen.has(p.category)) {
        seen.set(p.category, p);
      }
    }
    return Array.from(seen.entries()).map(([category, sample]) => ({
      id: category,
      title: category,
      subtitle: `${products.filter((p) => p.category === category).length} ITEMS`,
      image: sample.image,
    }));
  }, [publicCategories, products]);

  const homeRootRef = useRef<HTMLDivElement | null>(null);

  const pageSeo = useMemo(() => {
    if (activeView === 'PRODUCT_DETAIL' && selectedProduct) {
      const desc =
        selectedProduct.description?.trim() ||
        `${selectedProduct.name} (${selectedProduct.colorName}) — LAGIISM handcrafted coastal streetwear.`;
      const canonicalPath = `/product/${encodeURIComponent(selectedProduct.id)}`;
      return {
        title: `${selectedProduct.name} | LAGIISM`,
        description: desc.slice(0, 160),
        canonicalPath,
        imageUrl: selectedProduct.image,
        ogType: 'product' as const,
        productSchema: {
          name: selectedProduct.name,
          description: desc,
          sku: selectedProduct.specs.sku || selectedProduct.id,
          image: selectedProduct.image,
          priceVnd: selectedProduct.priceVnd,
          inStock: !selectedProduct.outOfStock,
          url: `https://lagiism.com${canonicalPath}`,
        },
      };
    }

    if (activeView === 'COLLECTIONS') {
      const matchedDrop = collectionCode
        ? publicDrops.find(
          (d) => d.code.trim().toLowerCase() === collectionCode.trim().toLowerCase()
        )
        : null;
      if (matchedDrop) {
        return {
          title: `${matchedDrop.name} — Lookbook & Collection | LAGIISM`,
          description:
            matchedDrop.description?.trim() ||
            `Explore the ${matchedDrop.name} editorial lookbook and shoppable pieces by LAGIISM.`,
          canonicalPath: `/collections/${encodeURIComponent(matchedDrop.code)}`,
          imageUrl: matchedDrop.lookbookImages?.[0]?.imageUrl || heroImage || undefined,
          ogType: 'website' as const,
          productSchema: null,
        };
      }
      return {
        title: 'Collections & Lookbook | LAGIISM',
        description:
          'Explore LAGIISM seasonal streetwear collections and full-outfit editorial lookbooks.',
        canonicalPath: '/collections',
        imageUrl: heroImage || undefined,
        ogType: 'website' as const,
        productSchema: null,
      };
    }

    if (activeView === 'ABOUT') {
      return {
        title: 'About LAGIISM — Born From The Coast, Built For The Streets',
        description:
          'Founded in 2027, LAGIISM is an independent Vietnamese streetwear label rooted in Lagi, Bình Thuận and shaped by Ho Chi Minh City street culture.',
        canonicalPath: '/about',
        imageUrl: heroImage || undefined,
        ogType: 'website' as const,
        productSchema: null,
      };
    }

    if (activeView === 'SHOP_ALL') {
      const titleSuffix = activeCollectionLabel
        ? `${activeCollectionLabel} — Shop | LAGIISM`
        : shopAllCategory !== 'ALL'
          ? `${shopAllCategory} — Shop | LAGIISM`
          : 'Shop All — LAGIISM Streetwear Archive';
      return {
        title: titleSuffix,
        description:
          'Explore LAGIISM handcrafted streetwear: sun-faded boxy tees, artisanal washed denim, and limited coastal drops.',
        canonicalPath:
          shopAllCategory !== 'ALL'
            ? `/shop/${encodeURIComponent(shopAllCategory.toLowerCase())}`
            : '/shop',
        imageUrl: heroImage || undefined,
        ogType: 'website' as const,
        productSchema: null,
      };
    }

    if (activeView === 'PROFILE') {
      return {
        title: 'Member Profile | LAGIISM',
        description: 'Manage your LAGIISM account, saved shipping info, and order history.',
        canonicalPath: '/profile',
        ogType: 'website' as const,
        productSchema: null,
      };
    }

    return {
      title: 'LAGIISM — Official Streetwear Store',
      description:
        'LAGIISM — Vietnamese streetwear brand from Lagi, Bình Thuận & Ho Chi Minh City. Handcrafted washed tees, artisanal denim, and limited drops.',
      canonicalPath: '/',
      imageUrl: heroImage || undefined,
      ogType: 'website' as const,
      productSchema: null,
    };
  }, [activeView, selectedProduct, activeCollectionLabel, shopAllCategory, heroImage, collectionCode, publicDrops]);

  useDocumentSeo(pageSeo);

  useHomeScrollAnimations({
    rootRef: homeRootRef,
    activeView,
    dropCategory,
    visibleProductCount: visibleDropFamilies.length,
    totalProductCount: products.length,
  });

  return (
    <div ref={homeRootRef} className="min-h-screen flex flex-col bg-[#F4F3EF] text-[#111111]">
      <Header
        activeView={activeView}
        bagCount={bagCount}
        checkoutEnabled={checkoutEnabled}
        searchQuery={searchQuery}
        products={products}
        categories={publicCategories}
        newArrivalDrops={newArrivalDrops}
        allDrops={publicDrops}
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
              tabs={categoryFilterTabs}
              activeCategory={dropCategory}
              visibleFamilies={visibleDropFamilies}
              totalCount={dropFamilies.length}
              hasMore={dropHasMore}
              sentinelRef={dropSentinelRef}
              onCategoryChange={handleDropCategoryChange}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={handleQuickAdd}
            />

            {showEditorialFilm &&
              originStorySection &&
              (originStorySection.imageUrl || originStorySection.title || originStorySection.content) && (
                <HomeEditorialFilm
                  imageUrl={originStorySection.imageUrl || undefined}
                  eyebrow={originStorySection.subtitle || undefined}
                  title={originStorySection.title || undefined}
                  content={originStorySection.content || undefined}
                  onNavigate={handleNavigate}
                />
              )}

            {showCategoryArchive && liveCategories.length > 0 && (
              <HomeCategoryArchive
                categories={liveCategories}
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
                checkoutEnabled={checkoutEnabled}
                onAddSetToBag={handleAddSetToBag}
                onSelectProduct={handleSelectProduct}
              />
            )}
          </>
        )}

        {activeView === 'SHOP_ALL' && (
          <ShopAllView
            products={shopFilteredProducts}
            categories={categoryFilterTabs}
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

        {activeView === 'PRODUCT_DETAIL' &&
          (selectedProduct ? (() => {
            const detailColorVariants = getSiblingVariants(
              { sku: selectedProduct.specs.sku, name: selectedProduct.name },
              products,
              (p) => p.specs.sku,
              (p) => p.name
            );
            const siblingIds = new Set(detailColorVariants.map((v) => v.id));
            siblingIds.add(selectedProduct.id);
            const detailRelated = groupProductsByFamily(
              products.filter((p) => !siblingIds.has(p.id)),
              (p) => p.specs.sku,
              (p) => p.name
            ).map((f) => f.primary);
            return (
              <ProductDetailView
                product={selectedProduct}
                sizeGuides={sizeGuides}
                colorVariants={detailColorVariants}
                relatedProducts={detailRelated}
                checkoutEnabled={checkoutEnabled}
                onBack={() =>
                  window.history.length > 1 ? navigate(-1) : navigate('/shop')
                }
                onAddToBag={handleQuickAdd}
                onBuyNow={handleBuyNow}
                onSelectProduct={handleSelectProduct}
                onSelectColorVariant={handleSelectColorVariant}
              />
            );
          })() : (
            <div className="min-h-[60vh] pt-28 pb-20 px-6 flex flex-col items-center justify-center text-center gap-4">
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#555555]">
                PRODUCT NOT FOUND OR LOADING...
              </p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="bg-white px-6 py-3 font-mono text-xs uppercase tracking-[0.1em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
              >
                BACK TO SHOP
              </button>
            </div>
          ))}

        {activeView === 'COLLECTIONS' && (
          <CollectionView
            drops={publicDrops}
            activeCollectionCode={collectionCode}
            products={products}
            onSelectProduct={handleSelectProduct}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {activeView === 'ABOUT' && (
          <AboutView sections={homepage?.sections} onNavigate={handleNavigate} />
        )}

        {activeView === 'PROFILE' && <ProfilePage />}
      </main>

      <Footer
        onNavigate={handleNavigate}
        settings={homepage?.settings}
        categories={publicCategories}
      />

      {checkoutEnabled && (
        <BagDrawer
          isOpen={isBagOpen}
          items={bag}
          settings={homepage?.settings}
          onClose={() => setBagOpen(false)}
          onUpdateQty={(key, delta) =>
            setBag((prev) => updateBagItemQuantity(prev, key, delta))
          }
          onRemoveItem={(key) => setBag((prev) => removeBagItem(prev, key))}
          onClearBag={() => setBag([])}
          onProceedToCheckout={handleProceedToCheckout}
        />
      )}

      <StorefrontToast toast={toast} />

      <InstagramOrderModal state={igOrderModal} onClose={() => setIgOrderModal(null)} />

      <AuthModal />
    </div>
  );
}
