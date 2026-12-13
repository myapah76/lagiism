import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RouteFallback } from '../../components/common/RouteFallback';
import { StorefrontApp } from '../../features/home/pages/StorefrontPage';

const AdminDashboardPage = lazy(() =>
  import('../../features/admin/pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminLoginPage = lazy(() =>
  import('../../features/admin/pages/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  }))
);
const UserAuthPage = lazy(() =>
  import('../../features/auth/pages/UserAuthPage').then((m) => ({
    default: m.UserAuthPage,
  }))
);
const OrderDetailPage = lazy(() =>
  import('../../features/order/pages/OrderDetailPage').then((m) => ({
    default: m.OrderDetailPage,
  }))
);
const CheckoutPage = lazy(() =>
  import('../../features/checkout/pages/CheckoutPage').then((m) => ({
    default: m.CheckoutPage,
  }))
);
const PolicyPage = lazy(() =>
  import('../../features/policies/pages/PolicyPage').then((m) => ({
    default: m.PolicyPage,
  }))
);
const VouchersPage = lazy(() =>
  import('../../features/vouchers/pages/VouchersPage').then((m) => ({
    default: m.VouchersPage,
  }))
);

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<StorefrontApp />} />
          <Route path="/shop" element={<StorefrontApp />} />
          <Route path="/shop/:categorySlug" element={<StorefrontApp />} />
          <Route path="/collections" element={<StorefrontApp />} />
          <Route path="/collections/:collectionCode" element={<StorefrontApp />} />
          <Route path="/shop-the-look" element={<Navigate to="/#shop-the-set" replace />} />
          <Route path="/product/:slug" element={<StorefrontApp />} />
          <Route path="/about" element={<StorefrontApp />} />
          <Route path="/profile" element={<StorefrontApp />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/vouchers" element={<VouchersPage />} />
          <Route path="/policies/:slug" element={<PolicyPage />} />
          <Route path="/order/:orderCode" element={<OrderDetailPage />} />
          <Route path="/login" element={<UserAuthPage initialMode="LOGIN" />} />
          <Route path="/register" element={<UserAuthPage initialMode="REGISTER" />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/*" element={<AdminDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
