import { ArrowLeft, LogOut, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { userService } from '../../../services/user.service';
import { useAuthStore } from '../../../stores/auth.store';
import { useUiStore } from '../../../stores/ui.store';
import { OrderDto } from '../../../types/api';
import { OrderHistoryList } from '../components/OrderHistoryList';
import { PasswordChangeForm } from '../components/PasswordChangeForm';
import { ProfileInfoForm } from '../components/ProfileInfoForm';

type ProfileTab = 'PROFILE' | 'HISTORY';

export function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, initialized, setUser, logout } = useAuthStore();
  const { openAuthModal } = useUiStore();

  const activeTab: ProfileTab =
    searchParams.get('tab')?.toLowerCase() === 'history' ? 'HISTORY' : 'PROFILE';

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loadingData, setLoadingData] = useState(false);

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
        setUser(profileRes.value);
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
            <img
              src="/images/lagiism-icon.png"
              alt=""
              aria-hidden="true"
              className={`h-3.5 w-auto object-contain shrink-0 ${
                activeTab === 'PROFILE' ? '' : 'invert'
              }`}
            />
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
          <ProfileInfoForm user={user} onUserUpdated={setUser} />
          <PasswordChangeForm
            onPasswordChanged={async () => {
              await logout();
              navigate('/', { replace: true });
              openAuthModal('LOGIN');
            }}
          />
        </div>
      ) : (
        <div
          id="panel-history"
          role="tabpanel"
          aria-labelledby="tab-history"
          className="mt-8 space-y-4"
        >
          <OrderHistoryList
            orders={orders}
            onOrderUpdated={(updated) =>
              setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
            }
            onExploreShop={() => navigate('/shop')}
          />
        </div>
      )}
    </section>
  );
}
