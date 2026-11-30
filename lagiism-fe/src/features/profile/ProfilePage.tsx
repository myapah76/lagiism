import axios from 'axios';
import { ArrowLeft, Lock, LogOut, Package, ShieldCheck, User as UserIcon } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/auth.service';
import { userService } from '../../services/user.service';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { OrderDto } from '../../types/api';
import { getOrderStatusBadgeClass } from '../../utils/orderStatus';
import { formatVND } from '../../utils/storeLogic';

const PHONE_REGEX = /^[0-9+\-\s().]{8,20}$/;

type ProfileTab = 'PROFILE' | 'HISTORY';

export function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, initialized, setUser, logout } = useAuthStore();
  const { openAuthModal } = useUiStore();

  const activeTab: ProfileTab =
    searchParams.get('tab')?.toLowerCase() === 'history' ? 'HISTORY' : 'PROFILE';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [defaultCity, setDefaultCity] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    let active = true;
    setLoadingData(true);
    Promise.allSettled([
      userService.getProfile(),
      userService.getOrderHistory(),
    ]).then(([profileRes, ordersRes]) => {
      if (!active) return;
      if (profileRes.status === 'fulfilled' && profileRes.value) {
        const p = profileRes.value;
        setFullName(p.fullName || '');
        setPhone(p.phone || '');
        setDefaultAddress(p.defaultAddress || '');
        setDefaultCity(p.defaultCity || '');
        setUser(p);
      } else {
        setFullName(user.fullName || '');
        setPhone(user.phone || '');
        setDefaultAddress(user.defaultAddress || '');
        setDefaultCity(user.defaultCity || '');
      }
      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value);
      }
      setLoadingData(false);
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleSelectTab = (tab: ProfileTab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'HISTORY') {
      next.set('tab', 'history');
    } else {
      next.delete('tab');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    setProfileError(null);
    setPhoneError(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setPhoneError('Enter a valid phone number (8–20 digits, e.g. 0901 234 567).');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await userService.updateProfile({
        fullName: trimmedName,
        phone: trimmedPhone,
        defaultAddress: defaultAddress.trim(),
        defaultCity: defaultCity.trim(),
      });
      setUser(updated);
      setProfileStatus('Profile information saved.');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to update profile.'
        : 'Failed to update profile.';
      setProfileError(msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setPasswordStatus('Password updated. Signing out for security...');
      await logout();
      navigate('/', { replace: true });
      openAuthModal('LOGIN');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Failed to change password.'
        : 'Failed to change password.';
      setPasswordError(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  if (!user) {
    return (
      <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-24 pb-20">
        <div className="max-w-lg mx-auto border border-[#111111] bg-white p-8 md:p-10 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
            LAGIISM // MEMBER ARCHIVE
          </p>
          <h1 className="text-2xl md:text-3xl font-black uppercase tracking-[-0.03em] text-[#111111] mt-2">
            {initialized ? 'SIGN IN REQUIRED' : 'CHECKING SESSION...'}
          </h1>
          <p className="text-sm text-[#555555] mt-3 leading-relaxed">
            Sign in to manage your profile details, shipping defaults, password, and order history.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('LOGIN')}
              className="min-h-[44px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors cursor-pointer"
            >
              SIGN IN
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[44px] border border-[#111111] bg-[#F4F3EF] text-[#111111] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#EAE8E1] transition-colors cursor-pointer"
            >
              BACK TO STOREFRONT
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-24 pb-20">
      {/* Top Breadcrumb / Back Action */}
      <div className="flex items-center justify-between pb-4 border-b border-[#111111]">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="min-h-[44px] inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#111111] hover:text-[#9E3E24] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>BACK TO STOREFRONT</span>
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="min-h-[44px] inline-flex items-center gap-2 border border-[#111111] bg-white px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#111111] hover:bg-[#9E3E24] hover:border-[#9E3E24] hover:text-[#F4F3EF] transition-colors cursor-pointer"
        >
          <LogOut size={13} aria-hidden="true" />
          <span>SIGN OUT</span>
        </button>
      </div>

      {/* Member Editorial Header */}
      <div className="py-8 md:py-10 border-b border-[#111111] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
            LAGIISM // MEMBER ARCHIVE
          </p>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-[-0.035em] text-[#0E0E0E] mt-2 leading-none">
            {user.fullName}
          </h1>
          <p className="font-mono text-xs text-[#555555] mt-2.5">{user.email}</p>
        </div>

        {/* Section Tabs: PROFILE (includes Password) | HISTORY */}
        <div
          role="tablist"
          aria-label="Member account sections"
          className="inline-flex border border-[#111111] bg-white self-start lg:self-auto"
        >
          <button
            type="button"
            role="tab"
            id="tab-profile"
            aria-selected={activeTab === 'PROFILE'}
            aria-controls="panel-profile"
            onClick={() => handleSelectTab('PROFILE')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
              activeTab === 'PROFILE'
                ? 'bg-[#0E0E0E] text-[#F4F3EF]'
                : 'bg-white text-[#111111] hover:bg-[#EAE8E1]'
            }`}
          >
            <UserIcon size={14} aria-hidden="true" />
            <span>PROFILE</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-history"
            aria-selected={activeTab === 'HISTORY'}
            aria-controls="panel-history"
            onClick={() => handleSelectTab('HISTORY')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] border-l border-[#111111] cursor-pointer transition-colors ${
              activeTab === 'HISTORY'
                ? 'bg-[#0E0E0E] text-[#F4F3EF]'
                : 'bg-white text-[#111111] hover:bg-[#EAE8E1]'
            }`}
          >
            <Package size={14} aria-hidden="true" />
            <span>HISTORY ({orders.length})</span>
          </button>
        </div>
      </div>

      {loadingData ? (
        <div className="py-20 text-center font-mono text-xs uppercase tracking-[0.12em] text-[#6E6D68]">
          LOADING ACCOUNT DATA...
        </div>
      ) : activeTab === 'PROFILE' ? (
        <div
          id="panel-profile"
          role="tabpanel"
          aria-labelledby="tab-profile"
          className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left Column: Profile & Default Shipping Info */}
          <form
            onSubmit={handleSaveProfile}
            noValidate
            className="lg:col-span-7 border border-[#111111] bg-white p-6 md:p-8 space-y-5"
          >
            <div className="pb-4 border-b border-[#D4D2CA] flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
                  ACCOUNT &amp; DELIVERY
                </p>
                <h2 className="text-xl font-black uppercase tracking-[-0.025em] text-[#111111] mt-1">
                  PROFILE INFORMATION
                </h2>
              </div>
              <UserIcon size={18} className="text-[#6E6D68] shrink-0" aria-hidden="true" />
            </div>

            {profileStatus && (
              <div
                role="status"
                className="border border-[#111111] bg-[#EAE8E1] px-4 py-3 font-mono text-xs text-[#111111]"
              >
                {profileStatus}
              </div>
            )}
            {profileError && (
              <div
                role="alert"
                className="border border-[#9E3E24] bg-[#9E3E24]/10 px-4 py-3 font-mono text-xs text-[#9E3E24]"
              >
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
                >
                  Default Phone
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (phoneError) setPhoneError(null);
                  }}
                  placeholder="0901 234 567"
                  aria-invalid={Boolean(phoneError)}
                  className={`w-full min-h-[44px] border px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20 ${
                    phoneError
                      ? 'border-[#9E3E24] bg-[#9E3E24]/5'
                      : 'border-[#111111] bg-[#F4F3EF]/40'
                  }`}
                />
                {phoneError && (
                  <p role="alert" className="mt-1.5 font-mono text-[11px] text-[#9E3E24]">
                    {phoneError}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-address"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
              >
                Default Shipping Address
              </label>
              <input
                id="profile-address"
                type="text"
                autoComplete="street-address"
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                placeholder="Street number, ward, district..."
                className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-city"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
              >
                City / Province
              </label>
              <input
                id="profile-city"
                type="text"
                autoComplete="address-level1"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                placeholder="TP.HCM / La Gi, Bình Thuận"
                className="w-full min-h-[44px] border border-[#111111] bg-[#F4F3EF]/40 px-3.5 py-2.5 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[46px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-7 py-3 font-mono text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {savingProfile ? 'SAVING...' : 'SAVE PROFILE'}
              </button>
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6D68]">
                USED TO PREFILL CHECKOUT
              </span>
            </div>
          </form>

          {/* Right Column: Password & Security (Combined into Profile) */}
          <form
            onSubmit={handleChangePassword}
            noValidate
            className="lg:col-span-5 border border-[#111111] bg-[#EAE8E1]/55 p-6 md:p-8 space-y-5"
          >
            <div className="pb-4 border-b border-[#111111]/20 flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6D68]">
                  CREDENTIALS
                </p>
                <h2 className="text-xl font-black uppercase tracking-[-0.025em] text-[#111111] mt-1">
                  PASSWORD &amp; SECURITY
                </h2>
              </div>
              <Lock size={18} className="text-[#6E6D68] shrink-0" aria-hidden="true" />
            </div>

            {passwordStatus && (
              <div
                role="status"
                className="border border-[#111111] bg-white px-4 py-3 font-mono text-xs text-[#111111]"
              >
                {passwordStatus}
              </div>
            )}
            {passwordError && (
              <div
                role="alert"
                className="border border-[#9E3E24] bg-[#9E3E24]/10 px-4 py-3 font-mono text-xs text-[#9E3E24]"
              >
                {passwordError}
              </div>
            )}

            <div className="flex items-start gap-2.5 border border-[#D4D2CA] bg-[#F4F3EF] p-3.5 font-mono text-[11px] text-[#555555] leading-relaxed">
              <ShieldCheck size={15} className="text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Changing your password revokes your current session token. You will be signed out to log in again.
              </span>
            </div>

            <div>
              <label
                htmlFor="profile-current-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
              >
                Current Password
              </label>
              <input
                id="profile-current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-new-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
              >
                New Password (min 8 chars)
              </label>
              <input
                id="profile-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-confirm-password"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#111111] mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="profile-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full min-h-[44px] border border-[#111111] bg-white px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full min-h-[46px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingPassword ? 'UPDATING...' : 'UPDATE PASSWORD'}
            </button>
          </form>
        </div>
      ) : (
        <div
          id="panel-history"
          role="tabpanel"
          aria-labelledby="tab-history"
          className="mt-8 space-y-4"
        >
          {orders.length === 0 ? (
            <div className="border border-[#111111] bg-white p-12 md:p-16 text-center">
              <p className="font-mono text-xs uppercase font-bold tracking-[0.08em] text-[#111111]">
                NO ORDERS IN YOUR ARCHIVE YET
              </p>
              <p className="font-mono text-[11px] text-[#6E6D68] mt-2 max-w-md mx-auto">
                Completed orders will appear here with shipping details, item specs, and fulfillment status.
              </p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="mt-6 min-h-[44px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors cursor-pointer"
              >
                EXPLORE COLLECTION
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="border border-[#111111] bg-white p-5 md:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#D4D2CA]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-xs font-bold uppercase text-[#111111]">
                      {order.orderCode}
                    </span>
                    <span className="font-mono text-[11px] uppercase text-[#6E6D68]">
                      {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  <span
                    className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${getOrderStatusBadgeClass(order.status)}`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-bold uppercase text-[#111111]">
                          {item.productName}
                        </span>
                        <span className="font-mono text-[11px] text-[#6E6D68] ml-2">
                          SIZE {item.size} × {item.quantity}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#111111] shrink-0">
                        {formatVND(item.unitPriceVnd * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-3.5 border-t border-[#D4D2CA] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <div className="space-y-1">
                    <span className="text-[#6E6D68] block">
                      {order.recipientPhone} · {order.shippingAddress}
                      {order.shippingCity ? `, ${order.shippingCity}` : ''}
                    </span>
                    {order.shippingCode && (
                      <span className="text-[#111111] font-bold block">
                        SHIPPING CODE: {order.shippingCode}
                        {order.trackingUrl && (
                          <>
                            {' · '}
                            <a
                              href={order.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline text-[#9E3E24] hover:opacity-80"
                            >
                              TRACK PACKAGE
                            </a>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <span className="font-mono-tabular font-bold text-[#111111]">
                    TOTAL: {formatVND(order.totalVnd)}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </section>
  );
}
