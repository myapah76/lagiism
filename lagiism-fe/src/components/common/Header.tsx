import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, Package, Search, User as UserIcon, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BRAND_INFO, PRODUCTS } from '../../data/catalog';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { DropCollectionDto } from '../../types/api';
import { ActiveView, Product } from '../../types/store';
import { formatVND } from '../../utils/storeLogic';

interface HeaderProps {
  activeView: ActiveView;
  bagCount: number;
  searchQuery: string;
  products?: Product[];
  newArrivalDrops?: DropCollectionDto[];
  onNavigate: (view: ActiveView, anchor?: string) => void;
  onOpenBag: () => void;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: Product) => void;
}

type MegaMenuKey = 'NEW_ARRIVALS' | 'SHOP_ALL' | 'T_SHIRTS' | 'DENIM';
type NavTabKey = MegaMenuKey | 'ABOUT';

interface CategoryNavItem {
  slug: string;
  label: string;
  to: string;
  subcategories?: { label: string; to: string }[];
}

const CATEGORIES: CategoryNavItem[] = [
  {
    slug: 'all',
    label: 'Shop All',
    to: '/shop',
  },
  {
    slug: 't-shirts',
    label: 'T-Shirts',
    to: '/shop?category=t-shirts',
    subcategories: [
      { label: 'All T-Shirts', to: '/shop?category=t-shirts' },
      { label: 'Washed Charcoal', to: '/shop?category=t-shirts&q=charcoal' },
      { label: 'Sun-Faded Indigo', to: '/shop?category=t-shirts&q=indigo' },
    ],
  },
  {
    slug: 'jeans',
    label: 'Jeans / Denim',
    to: '/shop?category=jeans',
    subcategories: [
      { label: 'All Denim', to: '/shop?category=jeans' },
      { label: 'Raw Denim (13oz)', to: '/shop?category=jeans&q=raw' },
      { label: 'Glossy Coated Denim', to: '/shop?category=jeans&q=coated' },
      { label: 'Washed Blue Denim', to: '/shop?category=jeans&q=washed' },
    ],
  },
];

interface NavTabConfig {
  key: NavTabKey;
  label: string;
  href: string;
  megaMenuCategorySlug?: 'new-arrivals' | 'all' | 't-shirts' | 'jeans';
}

const NAV_TABS: NavTabConfig[] = [
  {
    key: 'NEW_ARRIVALS',
    label: 'NEW ARRIVALS',
    href: '/shop?collection=new-arrivals',
    megaMenuCategorySlug: 'new-arrivals',
  },
  {
    key: 'SHOP_ALL',
    label: 'SHOP ALL',
    href: '/shop',
    megaMenuCategorySlug: 'all',
  },
  {
    key: 'ABOUT',
    label: 'ABOUT',
    href: '/about',
  },
];

function getMegaMenuLinks(
  tab: NavTabConfig | null,
  newArrivalDrops: DropCollectionDto[]
): { label: string; to: string }[] {
  if (!tab?.megaMenuCategorySlug) return [];
  if (tab.megaMenuCategorySlug === 'new-arrivals') {
    const drops =
      newArrivalDrops.length > 0
        ? newArrivalDrops.map((d) => ({
            label: d.name,
            to: `/shop?collection=${encodeURIComponent(d.code)}`,
          }))
        : [{ label: 'DROP 01', to: '/shop?collection=drop-01' }];
    return [...drops, { label: 'All New Arrivals', to: '/shop?collection=new-arrivals' }];
  }
  if (tab.megaMenuCategorySlug === 'all') {
    return CATEGORIES.map((c) => ({ label: c.label, to: c.to }));
  }
  const matched = CATEGORIES.find((c) => c.slug === tab.megaMenuCategorySlug);
  if (matched?.subcategories && matched.subcategories.length > 0) {
    return matched.subcategories;
  }
  return CATEGORIES.map((c) => ({ label: c.label, to: c.to }));
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  bagCount,
  searchQuery,
  products = PRODUCTS,
  newArrivalDrops = [],
  onNavigate,
  onOpenBag,
  onSearchChange,
  onSelectProduct,
}) => {
  const navigate = useNavigate();
  const [activeMegaMenu, setActiveMegaMenu] = useState<MegaMenuKey | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const hoverTimerRef = useRef<number | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const { user, logout } = useAuthStore();
  const { openAuthModal } = useUiStore();

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  // Close mega-menu & profile dropdown on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearHoverTimer();
        setActiveMegaMenu(null);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Dismiss profile dropdown on outside click
  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [profileMenuOpen]);

  const handleNavMouseEnter = (tab: NavTabConfig) => {
    clearHoverTimer();
    setProfileMenuOpen(false);
    if (!tab.megaMenuCategorySlug) {
      setActiveMegaMenu(null);
      return;
    }
    const key = tab.key as MegaMenuKey;
    if (activeMegaMenu) {
      // Switch immediately when mega-menu is already open
      setActiveMegaMenu(key);
      return;
    }
    // 150ms hover intent delay so accidental cursor sweeps don't flicker
    hoverTimerRef.current = window.setTimeout(() => {
      setActiveMegaMenu(key);
      hoverTimerRef.current = null;
    }, 150);
  };

  const handleWrapperMouseLeave = () => {
    clearHoverTimer();
    setActiveMegaMenu(null);
  };

  const closeMegaMenu = () => {
    clearHoverTimer();
    setActiveMegaMenu(null);
  };

  const handleRouteGo = (to: string) => {
    closeMegaMenu();
    setMobileMenuOpen(false);
    if (to === '/#drop-collection') {
      onNavigate('HOME', 'drop-collection');
      return;
    }
    if (to === '/shop-the-look') {
      onNavigate('HOME', 'shop-the-set');
      return;
    }
    if (to === '/about') {
      onNavigate('ABOUT');
      return;
    }
    navigate(to);
    window.scrollTo({ top: 0 });
  };

  const handleProfileSignOut = async () => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    closeMegaMenu();
    await logout();
    if (activeView === 'PROFILE') {
      onNavigate('HOME');
    }
  };

  const activeTabConfig = useMemo(
    () => NAV_TABS.find((t) => t.key === activeMegaMenu) ?? null,
    [activeMegaMenu]
  );

  const activeCategoryLinks = useMemo(
    () => getMegaMenuLinks(activeTabConfig, newArrivalDrops),
    [activeTabConfig, newArrivalDrops]
  );

  const trimmed = searchQuery.trim().toLowerCase();
  const quickMatches = useMemo(() => {
    if (!trimmed) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.nameVi.toLowerCase().includes(trimmed) ||
          p.category.toLowerCase().includes(trimmed) ||
          p.colorName.toLowerCase().includes(trimmed)
      )
      .slice(0, 6);
  }, [products, trimmed]);

  return (
    <>
      {/* Subtle Backdrop Dim Over Page Content Below Open Mega-Menu */}
      {activeMegaMenu && (
        <div
          aria-hidden="true"
          onClick={closeMegaMenu}
          className="fixed inset-0 top-14 z-30 bg-black/30 transition-opacity duration-150"
        />
      )}

      <header
        onMouseLeave={handleWrapperMouseLeave}
        className="fixed top-0 left-0 right-0 z-40 w-full bg-[#F4F3EF] border-b border-[#111111]"
      >
        {/* Top Sticky Header Bar */}
        <div className="relative w-full px-4 md:px-6 h-14 flex items-center justify-between gap-4">
          {/* Left Navigation (Desktop — Balenciaga-inspired micro-typography + 1px hover box) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-4"
          >
            {NAV_TABS.map((tab) => {
              const hasMegaMenu = Boolean(tab.megaMenuCategorySlug);
              const isHovered = hasMegaMenu && activeMegaMenu === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onMouseEnter={() => handleNavMouseEnter(tab)}
                  onFocus={() => {
                    setProfileMenuOpen(false);
                    if (hasMegaMenu) {
                      setActiveMegaMenu(tab.key as MegaMenuKey);
                    } else {
                      closeMegaMenu();
                    }
                  }}
                  onClick={() => handleRouteGo(tab.href)}
                  aria-expanded={hasMegaMenu ? isHovered : undefined}
                  className={`rounded-none font-mono text-[11px] font-normal tracking-widest uppercase text-[#111111] whitespace-nowrap cursor-pointer transition-colors px-2.5 py-1 border ${isHovered
                    ? 'border-[#111111] bg-[#F4F3EF]'
                    : 'border-transparent hover:border-[#111111]'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Mobile / Tablet Menu Trigger */}
          <div className="flex xl:hidden items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="w-10 h-10 -ml-2 inline-flex items-center justify-center text-[#111111] hover:bg-[#EAE8E1] cursor-pointer"
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>

          {/* Center Official Brand Wordmark (Dead-Centered) */}
          <button
            type="button"
            onClick={() => {
              closeMegaMenu();
              setMobileMenuOpen(false);
              onNavigate('HOME');
            }}
            className="absolute left-1/2 -translate-x-1/2 min-h-[44px] inline-flex items-center text-base md:text-lg font-normal tracking-[-0.04em] uppercase text-[#0E0E0E] whitespace-nowrap cursor-pointer"
          >
            {BRAND_INFO.name}
          </button>

          {/* Right Utility Actions: ACCOUNT & BAG (N) */}
          <div className="flex items-center gap-4 md:gap-5 shrink-0">
            {user ? (
              <div ref={profileMenuRef} className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => {
                    closeMegaMenu();
                    setProfileMenuOpen((v) => !v);
                  }}
                  aria-expanded={profileMenuOpen}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-normal tracking-widest uppercase text-[#111111] hover:text-[#9E3E24] whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span>ACCOUNT</span>
                  <ChevronDown
                    size={12}
                    aria-hidden="true"
                    className={`transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-56 bg-[#F4F3EF] border border-[#111111] z-50"
                  >
                    <div className="px-3.5 py-2.5 border-b border-[#D4D2CA] bg-[#EAE8E1]/60">
                      <p className="font-mono text-[10px] font-normal uppercase text-[#111111] truncate">
                        {user.fullName || 'LAGIISM MEMBER'}
                      </p>
                      <p className="font-mono text-[10px] font-normal text-[#6E6D68] truncate">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        closeMegaMenu();
                        onNavigate('PROFILE');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 font-mono text-[11px] font-normal uppercase text-[#111111] hover:bg-[#111111] hover:text-[#F4F3EF] cursor-pointer transition-colors"
                    >
                      <UserIcon size={13} aria-hidden="true" />
                      <span>PROFILE</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        closeMegaMenu();
                        navigate('/profile?tab=HISTORY');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 border-t border-[#D4D2CA] font-mono text-[11px] font-normal uppercase text-[#111111] hover:bg-[#111111] hover:text-[#F4F3EF] cursor-pointer transition-colors"
                    >
                      <Package size={13} aria-hidden="true" />
                      <span>ORDERS</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleProfileSignOut}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 border-t border-[#111111] font-mono text-[11px] font-normal uppercase text-[#9E3E24] hover:bg-[#9E3E24] hover:text-[#F4F3EF] cursor-pointer transition-colors"
                    >
                      <LogOut size={13} aria-hidden="true" />
                      <span>LOG OUT</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  closeMegaMenu();
                  openAuthModal('LOGIN');
                }}
                className="hidden sm:inline-flex items-center font-mono text-[11px] font-normal tracking-widest uppercase text-[#111111] hover:text-[#9E3E24] whitespace-nowrap cursor-pointer transition-colors"
              >
                ACCOUNT
              </button>
            )}

            <button
              type="button"
              data-testid="header-bag-button"
              onClick={() => {
                setProfileMenuOpen(false);
                closeMegaMenu();
                onOpenBag();
              }}
              className="inline-flex items-center font-mono text-[11px] font-normal tracking-widest uppercase text-[#111111] hover:text-[#9E3E24] whitespace-nowrap cursor-pointer transition-colors"
            >
              BAG ({bagCount})
            </button>
          </div>
        </div>

        {/* FULL-BLEED BALENCIAGA-INSPIRED HOVER MEGA-MENU DRAWER (Desktop) */}
        {activeTabConfig && (
          <div
            role="region"
            aria-label={`${activeTabConfig.label} navigation menu`}
            className="hidden xl:block w-full bg-[#F4F3EF] border-t border-[#111111]"
          >
            {/* 2. Full-Width Search Sub-Bar */}
            <div className="w-full border-b border-[#111111] bg-[#F4F3EF] px-6 py-3 flex items-center gap-3">
              <Search size={16} className="text-[#111111] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    closeMegaMenu();
                    navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                aria-label="Search LAGIISM catalog"
                placeholder="WHAT ARE YOU LOOKING FOR? / TÌM KIẾM SẢN PHẨM..."
                className="w-full bg-transparent font-mono text-xs uppercase tracking-widest text-[#111111] placeholder:text-[#6E6D68] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="font-mono text-[10px] uppercase tracking-widest text-[#6E6D68] hover:text-[#111111] cursor-pointer shrink-0"
                >
                  CLEAR
                </button>
              )}
            </div>

            {/* 3. Full-Bleed Category-Only Mega-Menu Panel */}
            <div className="w-full bg-[#F4F3EF] border-b border-[#111111] relative flex flex-col justify-between">
              {/* Top-Right Close Button */}
              <button
                type="button"
                onClick={closeMegaMenu}
                aria-label="Close mega-menu"
                className="absolute top-4 right-4 w-8 h-8 inline-flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-[#F4F3EF] transition-colors cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>

              {trimmed ? (
                /* Live Filtered Search Results */
                <div className="px-6 pt-8 pb-6 pr-14 space-y-3 max-w-2xl">
                  <p className="font-mono text-[10px] tracking-widest uppercase text-[#6E6D68]">
                    SEARCH RESULTS ({quickMatches.length})
                  </p>
                  {quickMatches.length === 0 ? (
                    <p className="text-sm text-[#6E6D68] pt-2">
                      No products matched &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#D4D2CA] border-t border-[#D4D2CA]">
                      {quickMatches.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            closeMegaMenu();
                            onSelectProduct(p);
                          }}
                          className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#EAE8E1] px-2 -mx-2 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.image}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-12 object-cover bg-[#EAE8E1] border border-[#D4D2CA] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-normal uppercase text-[#111111] truncate">
                                {p.name}
                              </p>
                              <p className="font-mono text-[10px] font-normal uppercase text-[#6E6D68]">
                                {p.category}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono-tabular text-xs font-normal text-[#111111] shrink-0">
                            {formatVND(p.priceVnd)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* Clean Category-Only Vertical List */
                <div className="px-6 pt-8 pb-8 pr-14">
                  <ul className="space-y-3 font-mono text-xs font-normal uppercase tracking-widest text-[#111111]">
                    {activeCategoryLinks.map((item) => (
                      <li key={item.label}>
                        <button
                          type="button"
                          onClick={() => handleRouteGo(item.to)}
                          className="text-left font-mono text-xs font-normal uppercase tracking-widest text-[#111111] hover:text-[#9E3E24] hover:underline underline-offset-4 cursor-pointer transition-colors"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="xl:hidden border-t border-[#111111] bg-[#F4F3EF] px-4 py-4 space-y-3"
          >
            <div className="flex items-center gap-2 border border-[#111111] bg-white px-3 py-2">
              <Search size={14} className="text-[#111111] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    setMobileMenuOpen(false);
                    navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                placeholder="SEARCH PRODUCTS..."
                className="w-full bg-transparent font-mono text-xs font-normal uppercase text-[#111111] placeholder:text-[#6E6D68] focus:outline-none"
              />
            </div>

            <div className="divide-y divide-[#D4D2CA] border-t border-[#D4D2CA]">
              {NAV_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleRouteGo(tab.href)}
                  className="w-full py-3 text-left font-mono text-xs font-normal tracking-widest uppercase text-[#111111] hover:text-[#9E3E24] cursor-pointer"
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[#111111] flex flex-col gap-2">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('PROFILE');
                    }}
                    className="w-full bg-[#111111] text-[#F4F3EF] py-3 font-mono text-xs font-normal tracking-widest uppercase cursor-pointer"
                  >
                    PROFILE ({user.fullName || user.email})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/profile?tab=HISTORY');
                    }}
                    className="w-full border border-[#111111] py-2.5 font-mono text-xs font-normal tracking-widest uppercase text-[#111111] cursor-pointer"
                  >
                    ORDERS
                  </button>
                  <button
                    type="button"
                    onClick={handleProfileSignOut}
                    className="w-full border border-[#111111] py-2.5 font-mono text-xs font-normal tracking-widest uppercase text-[#9E3E24] cursor-pointer"
                  >
                    LOG OUT
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal('LOGIN');
                  }}
                  className="w-full bg-[#111111] text-[#F4F3EF] py-3 font-mono text-xs font-normal tracking-widest uppercase cursor-pointer"
                >
                  ACCOUNT / SIGN IN
                </button>
              )}
            </div>
          </nav>
        )}
      </header>
    </>
  );
};
