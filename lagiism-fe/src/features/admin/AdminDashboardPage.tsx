import { ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { adminService } from '../../services/admin.service';
import { analyticsService } from '../../services/analytics.service';
import { catalogService } from '../../services/catalog.service';
import { cmsService } from '../../services/cms.service';
import { databaseService } from '../../services/database.service';
import { useAuthStore } from '../../stores/auth.store';
import {
  AccountDto,
  CategoryDto,
  CloudinaryConfigDto,
  DatabaseStatusDto,
  HomepageAggregateDto,
  OrderDto,
  OrderPlatformDto,
  ProductDto,
  SmtpConfigDto,
  VisitSummaryDto,
} from '../../types/api';
import { AdminAccountsPanel } from './AdminAccountsPanel';
import { AdminCatalogPanel } from './AdminCatalogPanel';
import { AdminCloudinaryPanel } from './AdminCloudinaryPanel';
import { AdminCmsPanel } from './AdminCmsPanel';
import { AdminOrdersPanel } from './AdminOrdersPanel';
import { AdminOverviewPanel } from './AdminOverviewPanel';
import { AdminPlatformsPanel } from './AdminPlatformsPanel';
import { AdminSmtpPanel } from './AdminSmtpPanel';

type AdminTab =
  | 'OVERVIEW'
  | 'ORDERS'
  | 'PLATFORMS'
  | 'CATALOG'
  | 'CMS'
  | 'ACCOUNTS'
  | 'SMTP'
  | 'CLOUDINARY'
  | 'DATABASE';

const ADMIN_TAB_ROUTES: Record<AdminTab, string> = {
  OVERVIEW: '/admin/overview',
  ORDERS: '/admin/orders',
  PLATFORMS: '/admin/orders/platforms',
  CATALOG: '/admin/catalog/products',
  ACCOUNTS: '/admin/users',
  CMS: '/admin/cms',
  SMTP: '/admin/integrations/smtp',
  CLOUDINARY: '/admin/integrations/cloudinary',
  DATABASE: '/admin/database',
};

function parseAdminRoute(pathname: string): {
  tab: AdminTab;
  catalogSection: 'PRODUCTS' | 'CATEGORIES';
} {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalized === '/admin/orders/platforms') {
    return { tab: 'PLATFORMS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/orders') {
    return { tab: 'ORDERS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/catalog/categories') {
    return { tab: 'CATALOG', catalogSection: 'CATEGORIES' };
  }
  if (normalized === '/admin/catalog' || normalized === '/admin/catalog/products') {
    return { tab: 'CATALOG', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/users') {
    return { tab: 'ACCOUNTS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/cms') {
    return { tab: 'CMS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/integrations/smtp' || normalized === '/admin/smtp') {
    return { tab: 'SMTP', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/integrations/cloudinary' || normalized === '/admin/cloudinary') {
    return { tab: 'CLOUDINARY', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/database') {
    return { tab: 'DATABASE', catalogSection: 'PRODUCTS' };
  }
  return { tab: 'OVERVIEW', catalogSection: 'PRODUCTS' };
}

export function AdminDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, initialized, checkSession, logout } = useAuthStore();

  const { tab: activeTab, catalogSection } = useMemo(
    () => parseAdminRoute(location.pathname),
    [location.pathname]
  );

  const [ordersMenuOpen, setOrdersMenuOpen] = useState(
    activeTab === 'ORDERS' || activeTab === 'PLATFORMS'
  );
  const [catalogMenuOpen, setCatalogMenuOpen] = useState(activeTab === 'CATALOG');
  const [integrationsMenuOpen, setIntegrationsMenuOpen] = useState(
    activeTab === 'SMTP' || activeTab === 'CLOUDINARY'
  );

  useEffect(() => {
    if (location.pathname === '/admin' || location.pathname === '/admin/') {
      navigate('/admin/overview', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (activeTab === 'ORDERS' || activeTab === 'PLATFORMS') setOrdersMenuOpen(true);
    if (activeTab === 'CATALOG') setCatalogMenuOpen(true);
    if (activeTab === 'SMTP' || activeTab === 'CLOUDINARY') setIntegrationsMenuOpen(true);
  }, [activeTab]);

  const goToTab = useCallback(
    (tab: AdminTab) => {
      navigate(ADMIN_TAB_ROUTES[tab]);
    },
    [navigate]
  );

  const goToCatalogSection = useCallback(
    (section: 'PRODUCTS' | 'CATEGORIES') => {
      navigate(section === 'CATEGORIES' ? '/admin/catalog/categories' : '/admin/catalog/products');
    },
    [navigate]
  );
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [platformEntities, setPlatformEntities] = useState<OrderPlatformDto[]>([]);
  const [homepage, setHomepage] = useState<HomepageAggregateDto | null>(null);
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [smtp, setSmtp] = useState<SmtpConfigDto | null>(null);
  const [cloudinary, setCloudinary] = useState<CloudinaryConfigDto | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatusDto | null>(null);
  const [visitSummary, setVisitSummary] = useState<VisitSummaryDto | null>(null);
  const [orderForUser, setOrderForUser] = useState<AccountDto | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!initialized) {
      checkSession();
    }
  }, [initialized, checkSession]);

  const loadCatalog = useCallback(async () => {
    const [prodRes, catRes] = await Promise.allSettled([
      catalogService.listAdminProducts(),
      catalogService.listAdminCategories(),
    ]);
    if (prodRes.status === 'fulfilled') setProducts(prodRes.value);
    if (catRes.status === 'fulfilled') setCategories(catRes.value);
  }, []);

  const loadOrders = useCallback(async () => {
    const [ordRes, accRes] = await Promise.allSettled([
      adminService.listOrders(),
      adminService.listAccounts(),
    ]);
    if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
    if (accRes.status === 'fulfilled') setAccounts(accRes.value);
  }, []);

  const loadHomepage = useCallback(async () => {
    try {
      setHomepage(await cmsService.getPublicHomepage());
    } catch {
      // ignore
    }
  }, []);

  const loadPlatforms = useCallback(async () => {
    try {
      setPlatformEntities(await adminService.listPlatforms());
    } catch {
      // ignore
    }
  }, []);

  const platforms = useMemo(() => {
    const activeCodes = platformEntities
      .filter((p) => p.active)
      .map((p) => p.code.toUpperCase());
    return activeCodes.length > 0 ? activeCodes : ['WEBSITE', 'INSTAGRAM'];
  }, [platformEntities]);

  useEffect(() => {
    if (!user) return;
    Promise.allSettled([
      catalogService.listAdminProducts(),
      catalogService.listAdminCategories(),
      adminService.listOrders(),
      adminService.listPlatforms(),
      cmsService.getPublicHomepage(),
      adminService.listAccounts(),
      adminService.getSmtpConfig(),
      adminService.getCloudinaryConfig(),
      databaseService.getStatus(),
      analyticsService.getVisitSummary(),
    ]).then(([prodRes, catRes, ordRes, platRes, cmsRes, accRes, smtpRes, cloudRes, dbRes, visitRes]) => {
      if (prodRes.status === 'fulfilled') setProducts(prodRes.value);
      if (catRes.status === 'fulfilled') setCategories(catRes.value);
      if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
      if (platRes.status === 'fulfilled') setPlatformEntities(platRes.value);
      if (cmsRes.status === 'fulfilled') setHomepage(cmsRes.value);
      if (accRes.status === 'fulfilled') setAccounts(accRes.value);
      if (smtpRes.status === 'fulfilled') setSmtp(smtpRes.value);
      if (cloudRes.status === 'fulfilled') setCloudinary(cloudRes.value);
      if (dbRes.status === 'fulfilled') setDbStatus(dbRes.value);
      if (visitRes.status === 'fulfilled') {
        setVisitSummary(visitRes.value);
      } else {
        setVisitSummary({ totalVisits: 0, uniqueVisitors: 0, todayVisits: 0, todayUniqueVisitors: 0 });
      }
    });
  }, [user]);

  // Refresh live Overview metrics (visits + orders) whenever returning to OVERVIEW tab
  useEffect(() => {
    if (!user || activeTab !== 'OVERVIEW') return;
    analyticsService
      .getVisitSummary()
      .then((res) => setVisitSummary(res))
      .catch(() => {
        setVisitSummary((prev) =>
          prev ?? { totalVisits: 0, uniqueVisitors: 0, todayVisits: 0, todayUniqueVisitors: 0 }
        );
      });
  }, [user, activeTab]);

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono text-xs uppercase">
        VERIFYING SESSION...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const hasAdminAccess =
    user.role === 'ADMIN' ||
    user.role === 'STAFF' ||
    (user.roles || []).some((r) => r === 'ADMIN' || r === 'STAFF');

  if (!hasAdminAccess) {
    return <Navigate to="/" replace />;
  }

  const handleExportDb = async () => {
    setNotice(null);
    try {
      const blob = await databaseService.exportSqlDump();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lagiism-backup-${new Date().toISOString().slice(0, 10)}.sql`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Database SQL dump exported.');
    } catch {
      setNotice('SQL export requires PostgreSQL runtime with pg_dump.');
    }
  };

  return (
    <div className="min-h-screen bg-white text-black flex flex-col md:flex-row">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-black p-6 flex flex-col justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555]">
            LAGIISM // ADMIN
          </p>
          <h1 className="text-xl font-black uppercase tracking-[-0.03em] mt-1">
            CONTROL PANEL
          </h1>
          <p className="font-mono text-[11px] text-[#555555] mt-2 break-all">
            {user.email} ({user.role})
          </p>

          <nav className="mt-6 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => goToTab('OVERVIEW')}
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
                    onClick={() => goToTab('ORDERS')}
                    className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                      activeTab === 'ORDERS'
                        ? 'bg-black text-white border-black font-bold'
                        : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                    }`}
                  >
                    <span>ORDER LIST</span>
                    <span className="opacity-75">{orders.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToTab('PLATFORMS')}
                    className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                      activeTab === 'PLATFORMS'
                        ? 'bg-black text-white border-black font-bold'
                        : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                    }`}
                  >
                    <span>PLATFORMS</span>
                    <span className="opacity-75">{platforms.length}</span>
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
                    onClick={() => goToCatalogSection('PRODUCTS')}
                    className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                      activeTab === 'CATALOG' && catalogSection === 'PRODUCTS'
                        ? 'bg-black text-white border-black font-bold'
                        : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                    }`}
                  >
                    <span>PRODUCTS</span>
                    <span className="opacity-75">{products.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goToCatalogSection('CATEGORIES')}
                    className={`text-left px-3 py-1.5 font-mono text-[11px] uppercase border cursor-pointer transition-colors flex items-center justify-between ${
                      activeTab === 'CATALOG' && catalogSection === 'CATEGORIES'
                        ? 'bg-black text-white border-black font-bold'
                        : 'bg-[#F4F4F4] text-black border-[#E0E0E0] hover:border-black'
                    }`}
                  >
                    <span>CATEGORIES</span>
                    <span className="opacity-75">{categories.length}</span>
                  </button>
                </div>
              )}
            </div>

            {(['ACCOUNTS', 'CMS'] as AdminTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => goToTab(tab)}
                className={`text-left px-3 py-2 font-mono text-xs uppercase border cursor-pointer transition-colors ${
                  activeTab === tab
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-black border-[#E0E0E0] hover:border-black'
                }`}
              >
                {tab === 'ACCOUNTS' ? 'USERS' : tab}
              </button>
            ))}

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
                    onClick={() => goToTab('SMTP')}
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
                    onClick={() => goToTab('CLOUDINARY')}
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
              onClick={() => goToTab('DATABASE')}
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
          onClick={() => logout()}
          className="mt-8 w-full border border-black py-2.5 font-mono text-xs font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
        >
          SIGN OUT
        </button>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        {notice && (
          <div className="mb-6 border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
            {notice}
          </div>
        )}

        {activeTab === 'OVERVIEW' && (
          <AdminOverviewPanel
            orders={orders}
            products={products}
            accounts={accounts}
            platforms={platforms}
            dbStatus={dbStatus}
            visitSummary={visitSummary}
            onNavigateOrders={() => goToTab('ORDERS')}
            onNavigatePlatforms={() => goToTab('PLATFORMS')}
          />
        )}

        {activeTab === 'ORDERS' && (
          <AdminOrdersPanel
            orders={orders}
            accounts={accounts}
            products={products}
            platforms={platforms}
            preselectedUser={orderForUser}
            onClearPreselectedUser={() => setOrderForUser(null)}
            onRefresh={loadOrders}
          />
        )}

        {activeTab === 'PLATFORMS' && (
          <AdminPlatformsPanel
            platforms={platformEntities}
            orders={orders}
            onRefresh={loadPlatforms}
          />
        )}

        {activeTab === 'CATALOG' && (
          <AdminCatalogPanel
            products={products}
            categories={categories}
            activeSection={catalogSection}
            onSectionChange={goToCatalogSection}
            onRefresh={loadCatalog}
          />
        )}

        {activeTab === 'ACCOUNTS' && (
          <AdminAccountsPanel
            accounts={accounts}
            onCreateOrderForUser={(targetUser) => {
              setOrderForUser(targetUser);
              goToTab('ORDERS');
            }}
          />
        )}

        {activeTab === 'CMS' && (
          <AdminCmsPanel homepage={homepage} onRefresh={loadHomepage} />
        )}

        {activeTab === 'SMTP' && <AdminSmtpPanel smtp={smtp} onUpdated={setSmtp} />}

        {activeTab === 'CLOUDINARY' && (
          <AdminCloudinaryPanel cloudinary={cloudinary} onUpdated={setCloudinary} />
        )}

        {activeTab === 'DATABASE' && (
          <div>
            <h2 className="text-2xl font-black uppercase tracking-[-0.03em] border-b border-black pb-3">
              DATABASE OPERATIONS
            </h2>
            <div className="mt-6 border border-black p-5 font-mono text-xs space-y-3">
              <p>
                Engine: <strong>{dbStatus?.databaseProduct}</strong> ({dbStatus?.databaseVersion})
              </p>
              <p>Healthy: {dbStatus?.healthy ? 'UP' : 'DOWN'}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                {Object.entries(dbStatus?.tableCounts || {}).map(([table, count]) => (
                  <div key={table} className="border border-[#E0E0E0] p-2">
                    <div className="text-[10px] text-[#555555]">{table}</div>
                    <div className="text-sm font-bold">{count}</div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleExportDb}
                className="mt-4 bg-black text-white px-5 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer"
              >
                EXPORT PG_DUMP (.SQL)
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
