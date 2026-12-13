import { ChevronDown } from 'lucide-react';
import { Dispatch, SetStateAction } from 'react';

export type AdminTab =
  | 'OVERVIEW'
  | 'ORDERS'
  | 'PLATFORMS'
  | 'CATALOG'
  | 'VOUCHERS'
  | 'CMS'
  | 'CMS_ABOUT'
  | 'CMS_FOOTER'
  | 'CMS_POLICIES'
  | 'CMS_SIZE_GUIDES'
  | 'CMS_SHOP_THE_SET'
  | 'ACCOUNTS'
  | 'SMTP'
  | 'CLOUDINARY'
  | 'DATABASE';

interface AdminSidebarProps {
  userEmail: string;
  userRole: string;
  activeTab: AdminTab;
  catalogSection: 'PRODUCTS' | 'CATEGORIES' | 'DROPS';
  ordersCount: number;
  platformsCount: number;
  productsCount: number;
  categoriesCount: number;
  dropsCount: number;
  vouchersCount: number;
  shopTheSetCount: number;
  ordersMenuOpen: boolean;
  setOrdersMenuOpen: Dispatch<SetStateAction<boolean>>;
  catalogMenuOpen: boolean;
  setCatalogMenuOpen: Dispatch<SetStateAction<boolean>>;
  cmsMenuOpen: boolean;
  setCmsMenuOpen: Dispatch<SetStateAction<boolean>>;
  integrationsMenuOpen: boolean;
  setIntegrationsMenuOpen: Dispatch<SetStateAction<boolean>>;
  onGoToTab: (tab: AdminTab) => void;
  onGoToCatalogSection: (section: 'PRODUCTS' | 'CATEGORIES' | 'DROPS') => void;
  onLogout: () => void;
}

export function AdminSidebar({
  userEmail,
  userRole,
  activeTab,
  catalogSection,
  ordersCount,
  platformsCount,
  productsCount,
  categoriesCount,
  dropsCount,
  vouchersCount,
  shopTheSetCount,
  ordersMenuOpen,
  setOrdersMenuOpen,
  catalogMenuOpen,
  setCatalogMenuOpen,
  cmsMenuOpen,
  setCmsMenuOpen,
  integrationsMenuOpen,
  setIntegrationsMenuOpen,
  onGoToTab,
  onGoToCatalogSection,
  onLogout,
}: AdminSidebarProps) {
  return (
    <aside className="w-full md:w-64 md:fixed md:inset-y-0 md:left-0 md:z-30 md:h-screen md:overflow-y-auto bg-white border-b md:border-b-0 md:border-r border-black p-6 flex flex-col justify-between">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555]">
          LAGIISM // ADMIN
        </p>
        <h1 className="text-xl font-black uppercase tracking-[-0.03em] mt-1">
          CONTROL PANEL
        </h1>
        <p className="font-mono text-[11px] text-[#555555] mt-2 break-all">
          {userEmail} ({userRole})
        </p>

        <nav className="mt-6 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onGoToTab('OVERVIEW')}
            className={`text-left px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
              activeTab === 'OVERVIEW'
                ? 'bg-black text-white border-black'
                : 'bg-white text-black border-[#E0E0E0] hover:border-black'
            }`}
          >
            OVERVIEW
          </button>

          {/* Collapsible ORDERS Dropdown (Order List & Platforms) */}
          <div>
            <button
              type="button"
              aria-expanded={ordersMenuOpen}
              onClick={() => setOrdersMenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
                activeTab === 'ORDERS' || activeTab === 'PLATFORMS'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-[#E0E0E0] hover:border-black'
              }`}
            >
              <span>ORDERS</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  ordersMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {ordersMenuOpen && (
              <div className="mt-1 ml-3 pl-2.5 border-l border-black flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onGoToTab('ORDERS')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'ORDERS'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>ORDER LIST</span>
                  <span className="opacity-75">{ordersCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('PLATFORMS')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'PLATFORMS'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>PLATFORMS</span>
                  <span className="opacity-75">{platformsCount}</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible CATALOG Dropdown (Products & Categories) */}
          <div>
            <button
              type="button"
              aria-expanded={catalogMenuOpen}
              onClick={() => setCatalogMenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
                activeTab === 'CATALOG'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-[#E0E0E0] hover:border-black'
              }`}
            >
              <span>CATALOG</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  catalogMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {catalogMenuOpen && (
              <div className="mt-1 ml-3 pl-2.5 border-l border-black flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onGoToCatalogSection('PRODUCTS')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'CATALOG' && catalogSection === 'PRODUCTS'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>PRODUCTS</span>
                  <span className="opacity-75">{productsCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGoToCatalogSection('CATEGORIES')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'CATALOG' && catalogSection === 'CATEGORIES'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>CATEGORIES</span>
                  <span className="opacity-75">{categoriesCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGoToCatalogSection('DROPS')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'CATALOG' && catalogSection === 'DROPS'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>COLLECTIONS</span>
                  <span className="opacity-75">{dropsCount}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onGoToTab('VOUCHERS')}
            className={`text-left px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors flex items-center justify-between ${
              activeTab === 'VOUCHERS'
                ? 'bg-black text-white border-black'
                : 'bg-white text-black border-[#E0E0E0] hover:border-black'
            }`}
          >
            <span>VOUCHERS</span>
            <span className="opacity-75">{vouchersCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onGoToTab('ACCOUNTS')}
            className={`text-left px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
              activeTab === 'ACCOUNTS'
                ? 'bg-black text-white border-black'
                : 'bg-white text-black border-[#E0E0E0] hover:border-black'
            }`}
          >
            USERS
          </button>

          {/* Collapsible CMS Dropdown */}
          <div>
            <button
              type="button"
              aria-expanded={cmsMenuOpen}
              onClick={() => setCmsMenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
                activeTab === 'CMS' ||
                activeTab === 'CMS_ABOUT' ||
                activeTab === 'CMS_FOOTER' ||
                activeTab === 'CMS_POLICIES' ||
                activeTab === 'CMS_SIZE_GUIDES' ||
                activeTab === 'CMS_SHOP_THE_SET'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-[#E0E0E0] hover:border-black'
              }`}
            >
              <span>CMS</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  cmsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {cmsMenuOpen && (
              <div className="mt-1 ml-3 pl-2.5 border-l border-black flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CMS'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  HOMEPAGE CMS
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS_ABOUT')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CMS_ABOUT'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  ABOUT US
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS_FOOTER')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CMS_FOOTER'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  FOOTER &amp; CONTACT
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS_POLICIES')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CMS_POLICIES'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  POLICIES
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS_SIZE_GUIDES')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CMS_SIZE_GUIDES'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  SIZE GUIDES
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CMS_SHOP_THE_SET')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                    activeTab === 'CMS_SHOP_THE_SET'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  <span>SHOP THE SET</span>
                  <span className="opacity-75">{shopTheSetCount}</span>
                </button>
              </div>
            )}
          </div>

          {/* Collapsible INTEGRATIONS Dropdown (SMTP & Cloudinary) */}
          <div>
            <button
              type="button"
              aria-expanded={integrationsMenuOpen}
              onClick={() => setIntegrationsMenuOpen((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
                activeTab === 'SMTP' || activeTab === 'CLOUDINARY'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-[#E0E0E0] hover:border-black'
              }`}
            >
              <span>INTEGRATIONS</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`transition-transform duration-150 ${
                  integrationsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {integrationsMenuOpen && (
              <div className="mt-1 ml-3 pl-2.5 border-l border-black flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onGoToTab('SMTP')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'SMTP'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  SMTP
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('CLOUDINARY')}
                  className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                    activeTab === 'CLOUDINARY'
                      ? 'bg-black text-white border-black font-bold'
                      : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                  }`}
                >
                  CLOUDINARY
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onGoToTab('DATABASE')}
            className={`text-left px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
              activeTab === 'DATABASE'
                ? 'bg-black text-white border-black'
                : 'bg-white text-black border-[#E0E0E0] hover:border-black'
            }`}
          >
            DATABASE
          </button>
        </nav>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-8 w-full border border-black py-2.5 font-mono text-xs font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
      >
        SIGN OUT
      </button>
    </aside>
  );
}
