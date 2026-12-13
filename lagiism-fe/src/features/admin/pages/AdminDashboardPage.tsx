import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { adminService } from '../../../services/admin.service';
import { catalogService } from '../../../services/catalog.service';
import { cmsService } from '../../../services/cms.service';
import { databaseService } from '../../../services/database.service';
import { voucherService } from '../../../services/voucher.service';
import { useAuthStore } from '../../../stores/auth.store';
import {
  AccountDto,
  CategoryDto,
  CloudinaryConfigDto,
  DatabaseStatusDto,
  DropCollectionDto,
  HomepageAggregateDto,
  OrderDto,
  OrderPlatformDto,
  ProductDto,
  SmtpConfigDto,
  VoucherDto,
} from '../../../types/api';
import { AdminAccountsPanel } from '../components/accounts/AdminAccountsPanel';
import { AdminCatalogPanel } from '../components/catalog/AdminCatalogPanel';
import { AdminCmsPanel } from '../components/cms/AdminCmsPanel';
import { AdminPoliciesPanel } from '../components/cms/AdminPoliciesPanel';
import { AdminShopTheSetPanel } from '../components/cms/AdminShopTheSetPanel';
import { AdminSidebar, AdminTab } from '../components/common/AdminSidebar';
import { AdminDatabasePanel } from '../components/database/AdminDatabasePanel';
import { AdminCloudinaryPanel } from '../components/integrations/AdminCloudinaryPanel';
import { AdminSmtpPanel } from '../components/integrations/AdminSmtpPanel';
import { AdminOrdersPanel } from '../components/orders/AdminOrdersPanel';
import { AdminPlatformsPanel } from '../components/orders/AdminPlatformsPanel';
import { AdminOverviewPanel } from '../components/overview/AdminOverviewPanel';
import { AdminVouchersPanel } from '../components/vouchers/AdminVouchersPanel';

const ADMIN_TAB_ROUTES: Record<AdminTab, string> = {
  OVERVIEW: '/admin/overview',
  ORDERS: '/admin/orders',
  PLATFORMS: '/admin/orders/platforms',
  CATALOG: '/admin/catalog/products',
  VOUCHERS: '/admin/vouchers',
  ACCOUNTS: '/admin/users',
  CMS: '/admin/cms',
  CMS_ABOUT: '/admin/cms/about',
  CMS_FOOTER: '/admin/cms/footer',
  CMS_POLICIES: '/admin/cms/policies',
  CMS_SIZE_GUIDES: '/admin/cms/size-guides',
  CMS_SHOP_THE_SET: '/admin/cms/shop-the-set',
  SMTP: '/admin/integrations/smtp',
  CLOUDINARY: '/admin/integrations/cloudinary',
  DATABASE: '/admin/database',
};

function parseAdminRoute(pathname: string): {
  tab: AdminTab;
  catalogSection: 'PRODUCTS' | 'CATEGORIES' | 'DROPS';
} {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase();
  if (normalized === '/admin/orders/platforms') {
    return { tab: 'PLATFORMS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/orders') {
    return { tab: 'ORDERS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/catalog/collections' || normalized === '/admin/catalog/drops') {
    return { tab: 'CATALOG', catalogSection: 'DROPS' };
  }
  if (normalized === '/admin/catalog/categories') {
    return { tab: 'CATALOG', catalogSection: 'CATEGORIES' };
  }
  if (normalized === '/admin/catalog' || normalized === '/admin/catalog/products') {
    return { tab: 'CATALOG', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/vouchers') {
    return { tab: 'VOUCHERS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/users') {
    return { tab: 'ACCOUNTS', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/cms/about') {
    return { tab: 'CMS_ABOUT', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/cms/footer') {
    return { tab: 'CMS_FOOTER', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/cms/policies') {
    return { tab: 'CMS_POLICIES', catalogSection: 'PRODUCTS' };
  }
  if (normalized === '/admin/cms/size-guides') {
    return { tab: 'CMS_SIZE_GUIDES', catalogSection: 'PRODUCTS' };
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
  const isCmsTab =
    activeTab === 'CMS' ||
    activeTab === 'CMS_ABOUT' ||
    activeTab === 'CMS_FOOTER' ||
    activeTab === 'CMS_POLICIES' ||
    activeTab === 'CMS_SIZE_GUIDES' ||
    activeTab === 'CMS_SHOP_THE_SET';
  const [cmsMenuOpen, setCmsMenuOpen] = useState(isCmsTab);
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
    if (isCmsTab) setCmsMenuOpen(true);
    if (activeTab === 'SMTP' || activeTab === 'CLOUDINARY') setIntegrationsMenuOpen(true);
  }, [activeTab]);

  const goToTab = useCallback(
    (tab: AdminTab) => {
      navigate(ADMIN_TAB_ROUTES[tab]);
    },
    [navigate]
  );

  const goToCatalogSection = useCallback(
    (section: 'PRODUCTS' | 'CATEGORIES' | 'DROPS') => {
      if (section === 'DROPS') {
        navigate('/admin/catalog/collections');
      } else if (section === 'CATEGORIES') {
        navigate('/admin/catalog/categories');
      } else {
        navigate('/admin/catalog/products');
      }
    },
    [navigate]
  );
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [drops, setDrops] = useState<DropCollectionDto[]>([]);
  const [vouchers, setVouchers] = useState<VoucherDto[]>([]);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [platformEntities, setPlatformEntities] = useState<OrderPlatformDto[]>([]);
  const [homepage, setHomepage] = useState<HomepageAggregateDto | null>(null);
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [smtp, setSmtp] = useState<SmtpConfigDto | null>(null);
  const [cloudinary, setCloudinary] = useState<CloudinaryConfigDto | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatusDto | null>(null);
  const [orderForUser, setOrderForUser] = useState<AccountDto | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!initialized) {
      checkSession();
    }
  }, [initialized, checkSession]);

  const loadCatalog = useCallback(async () => {
    const [prodRes, catRes, dropRes] = await Promise.allSettled([
      catalogService.listAdminProducts(),
      catalogService.listAdminCategories(),
      catalogService.listAdminDrops(),
    ]);
    if (prodRes.status === 'fulfilled') setProducts(prodRes.value);
    if (catRes.status === 'fulfilled') setCategories(catRes.value);
    if (dropRes.status === 'fulfilled') setDrops(dropRes.value);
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

  const loadVouchers = useCallback(async () => {
    try {
      setVouchers(await voucherService.listAdminVouchers());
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
      catalogService.listAdminDrops(),
      adminService.listOrders(),
      adminService.listPlatforms(),
      cmsService.getPublicHomepage(),
      adminService.listAccounts(),
      adminService.getSmtpConfig(),
      adminService.getCloudinaryConfig(),
      databaseService.getStatus(),
      voucherService.listAdminVouchers(),
    ]).then(([prodRes, catRes, dropRes, ordRes, platRes, cmsRes, accRes, smtpRes, cloudRes, dbRes, vouchRes]) => {
      if (prodRes.status === 'fulfilled') setProducts(prodRes.value);
      if (catRes.status === 'fulfilled') setCategories(catRes.value);
      if (dropRes.status === 'fulfilled') setDrops(dropRes.value);
      if (ordRes.status === 'fulfilled') setOrders(ordRes.value);
      if (platRes.status === 'fulfilled') setPlatformEntities(platRes.value);
      if (cmsRes.status === 'fulfilled') setHomepage(cmsRes.value);
      if (accRes.status === 'fulfilled') setAccounts(accRes.value);
      if (smtpRes.status === 'fulfilled') setSmtp(smtpRes.value);
      if (cloudRes.status === 'fulfilled') setCloudinary(cloudRes.value);
      if (dbRes.status === 'fulfilled') setDbStatus(dbRes.value);
      if (vouchRes.status === 'fulfilled') setVouchers(vouchRes.value);
    });
  }, [user]);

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
        dropsCount={drops.length}
        vouchersCount={vouchers.length}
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

      <main className="flex-1 min-w-0 md:ml-64 p-6 md:p-10">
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
            homepage={homepage}
            preselectedUser={orderForUser}
            onClearPreselectedUser={() => setOrderForUser(null)}
            onRefresh={loadOrders}
            onRefreshHomepage={loadHomepage}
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
            drops={drops}
            activeSection={catalogSection}
            onSectionChange={goToCatalogSection}
            onRefresh={loadCatalog}
          />
        )}

        {activeTab === 'VOUCHERS' && (
          <AdminVouchersPanel
            vouchers={vouchers}
            categories={categories}
            onRefresh={loadVouchers}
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
          <AdminCmsPanel homepage={homepage} onRefresh={loadHomepage} section="HOMEPAGE" />
        )}

        {activeTab === 'CMS_ABOUT' && (
          <AdminCmsPanel homepage={homepage} onRefresh={loadHomepage} section="ABOUT" />
        )}

        {activeTab === 'CMS_FOOTER' && (
          <AdminCmsPanel homepage={homepage} onRefresh={loadHomepage} section="FOOTER" />
        )}

        {activeTab === 'CMS_POLICIES' && (
          <AdminPoliciesPanel homepage={homepage} onRefresh={loadHomepage} />
        )}

        {activeTab === 'CMS_SIZE_GUIDES' && (
          <AdminCmsPanel homepage={homepage} onRefresh={loadHomepage} section="SIZE_GUIDES" />
        )}

        {activeTab === 'CMS_SHOP_THE_SET' && (
          <AdminShopTheSetPanel
            products={products}
            categories={categories}
            homepage={homepage}
            onRefresh={loadCatalog}
            onRefreshHomepage={loadHomepage}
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
