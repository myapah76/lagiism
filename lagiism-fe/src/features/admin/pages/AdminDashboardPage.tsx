import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { adminService } from '../../../services/admin.service';
import { analyticsService } from '../../../services/analytics.service';
import { catalogService } from '../../../services/catalog.service';
import { cmsService } from '../../../services/cms.service';
import { databaseService } from '../../../services/database.service';
import { useAuthStore } from '../../../stores/auth.store';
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
} from '../../../types/api';
import { AdminAccountsPanel } from '../components/accounts/AdminAccountsPanel';
import { AdminCatalogPanel } from '../components/catalog/AdminCatalogPanel';
import { AdminCmsPanel } from '../components/cms/AdminCmsPanel';
import { AdminShopTheSetPanel } from '../components/cms/AdminShopTheSetPanel';
import { AdminSidebar, AdminTab } from '../components/common/AdminSidebar';
import { AdminDatabasePanel } from '../components/database/AdminDatabasePanel';
import { AdminCloudinaryPanel } from '../components/integrations/AdminCloudinaryPanel';
import { AdminSmtpPanel } from '../components/integrations/AdminSmtpPanel';
import { AdminOrdersPanel } from '../components/orders/AdminOrdersPanel';
import { AdminPlatformsPanel } from '../components/orders/AdminPlatformsPanel';
import { AdminOverviewPanel } from '../components/overview/AdminOverviewPanel';

const ADMIN_TAB_ROUTES: Record<AdminTab, string> = {
  OVERVIEW: '/admin/overview',
  ORDERS: '/admin/orders',
  PLATFORMS: '/admin/orders/platforms',
  CATALOG: '/admin/catalog/products',
  ACCOUNTS: '/admin/users',
  CMS: '/admin/cms',
  CMS_SHOP_THE_SET: '/admin/cms/shop-the-set',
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
  if (normalized === '/admin/cms/shop-the-set') {
    return { tab: 'CMS_SHOP_THE_SET', catalogSection: 'PRODUCTS' };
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
  const [cmsMenuOpen, setCmsMenuOpen] = useState(
    activeTab === 'CMS' || activeTab === 'CMS_SHOP_THE_SET'
  );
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
    if (activeTab === 'CMS' || activeTab === 'CMS_SHOP_THE_SET') setCmsMenuOpen(true);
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

  return (
    <div className="min-h-screen bg-white text-black flex flex-col md:flex-row">
      <AdminSidebar
        userEmail={user.email}
        userRole={user.role}
        activeTab={activeTab}
        catalogSection={catalogSection}
        ordersCount={orders.length}
        platformsCount={platforms.length}
        productsCount={products.length}
        categoriesCount={categories.length}
        shopTheSetCount={products.filter((p) => p.setSlot === 'TOP' || p.setSlot === 'BOTTOM').length}
        ordersMenuOpen={ordersMenuOpen}
        setOrdersMenuOpen={setOrdersMenuOpen}
        catalogMenuOpen={catalogMenuOpen}
        setCatalogMenuOpen={setCatalogMenuOpen}
        cmsMenuOpen={cmsMenuOpen}
        setCmsMenuOpen={setCmsMenuOpen}
        integrationsMenuOpen={integrationsMenuOpen}
        setIntegrationsMenuOpen={setIntegrationsMenuOpen}
        onGoToTab={goToTab}
        onGoToCatalogSection={goToCatalogSection}
        onLogout={() => logout()}
      />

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

        {activeTab === 'CMS_SHOP_THE_SET' && (
          <AdminShopTheSetPanel
            products={products}
            categories={categories}
            onRefresh={loadCatalog}
          />
        )}

        {activeTab === 'SMTP' && <AdminSmtpPanel smtp={smtp} onUpdated={setSmtp} />}

        {activeTab === 'CLOUDINARY' && (
          <AdminCloudinaryPanel cloudinary={cloudinary} onUpdated={setCloudinary} />
        )}

        {activeTab === 'DATABASE' && (
          <AdminDatabasePanel dbStatus={dbStatus} onNotice={setNotice} />
        )}
      </main>
    </div>
  );
}
