import axios from 'axios';
import { Boxes, Check, ChevronDown, ShoppingBag, Truck } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { adminService } from '../../../../services/admin.service';
import { cmsService } from '../../../../services/cms.service';
import { useAuthStore } from '../../../../stores/auth.store';
import { AccountDto, HomepageAggregateDto, OrderDto, ProductDto } from '../../../../types/api';
import { CHECKOUT_ENABLED_SETTING_KEY, isCheckoutEnabled } from '../../../../utils/instagramOrder';
import {
  getOrderStatusActionButtonClass,
  getOrderStatusBadgeClass,
} from '../../../../utils/orderStatus';
import { getPlatformColorTheme } from '../../../../utils/platformColors';
import { formatVND } from '../../../../utils/storeLogic';
import { AdminBulkActionBar, BulkActionItem } from '../common/AdminBulkActionBar';
import { AdminPagination } from '../common/AdminPagination';
import { AdminInventoryModal } from './AdminInventoryModal';
import { AdminOrderDetailModal, NEXT_STATUS_RULE } from './AdminOrderDetailModal';
import { CreateOrderModal } from './CreateOrderModal';

interface AdminOrdersPanelProps {
  orders: OrderDto[];
  accounts: AccountDto[];
  products: ProductDto[];
  platforms?: string[];
  homepage?: HomepageAggregateDto | null;
  preselectedUser?: AccountDto | null;
  onClearPreselectedUser: () => void;
  onRefresh: () => Promise<void>;
  onRefreshHomepage?: () => Promise<void>;
}

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];
const DEFAULT_ORDER_SOURCES = ['WEBSITE', 'INSTAGRAM'];

export function AdminOrdersPanel({
  orders,
  accounts,
  products,
  platforms = DEFAULT_ORDER_SOURCES,
  homepage,
  preselectedUser,
  onClearPreselectedUser,
  onRefresh,
  onRefreshHomepage,
}: AdminOrdersPanelProps) {
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin =
    currentUser?.role === 'ADMIN' || (currentUser?.roles || []).includes('ADMIN');

  const [togglingFreeShipping, setTogglingFreeShipping] = useState(false);
  const freeShippingEnabled = homepage?.settings?.free_shipping_enabled === 'true';
  const [togglingCheckout, setTogglingCheckout] = useState(false);
  const checkoutEnabled = isCheckoutEnabled(homepage?.settings);

  const [stdMinDays, setStdMinDays] = useState(
    homepage?.settings?.delivery_standard_min_days || '2'
  );
  const [stdMaxDays, setStdMaxDays] = useState(
    homepage?.settings?.delivery_standard_max_days || '4'
  );
  const [preOrderExtraDays, setPreOrderExtraDays] = useState(
    homepage?.settings?.delivery_preorder_extra_days || '7'
  );
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [paidNotifyEmail, setPaidNotifyEmail] = useState(
    homepage?.settings?.order_paid_notify_email || 'nbamoxic@gmail.com'
  );
  const [savingNotifyEmail, setSavingNotifyEmail] = useState(false);

  useEffect(() => {
    if (homepage?.settings) {
      setStdMinDays(homepage.settings.delivery_standard_min_days || '2');
      setStdMaxDays(homepage.settings.delivery_standard_max_days || '4');
      setPreOrderExtraDays(homepage.settings.delivery_preorder_extra_days || '7');
      setPaidNotifyEmail(homepage.settings.order_paid_notify_email || 'nbamoxic@gmail.com');
    }
  }, [homepage?.settings]);

  const handleSavePaidNotifyEmail = async () => {
    const cleaned = paidNotifyEmail
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const invalid = cleaned.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (cleaned.length === 0 || invalid) {
      setError(
        invalid
          ? `Invalid email address: ${invalid}`
          : 'Please enter at least one valid email address.'
      );
      return;
    }
    const joined = cleaned.join(', ');
    setSavingNotifyEmail(true);
    setError(null);
    setNotice(null);
    try {
      await cmsService.updateSettings({
        order_paid_notify_email: joined,
      });
      await onRefreshHomepage?.();
      setPaidNotifyEmail(joined);
      setNotice(`Paid order alert email saved: ${joined}`);
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save paid order alert email.'
          : 'Failed to save paid order alert email.'
      );
    } finally {
      setSavingNotifyEmail(false);
    }
  };

  const handleSaveDeliveryTime = async () => {
    const min = Math.max(1, Number.parseInt(stdMinDays, 10) || 2);
    const max = Math.max(min, Number.parseInt(stdMaxDays, 10) || 4);
    const extra = Math.max(1, Number.parseInt(preOrderExtraDays, 10) || 7);
    setSavingDelivery(true);
    setError(null);
    setNotice(null);
    try {
      await cmsService.updateSettings({
        delivery_standard_min_days: String(min),
        delivery_standard_max_days: String(max),
        delivery_preorder_extra_days: String(extra),
      });
      await onRefreshHomepage?.();
      setNotice(
        `Delivery time saved: Standard ${min}–${max} days · Pre-Order +${extra} days (${min + extra}–${max + extra} days).`
      );
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save delivery time settings.'
          : 'Failed to save delivery time settings.'
      );
    } finally {
      setSavingDelivery(false);
    }
  };

  const handleToggleFreeShipping = async () => {
    setTogglingFreeShipping(true);
    setError(null);
    setNotice(null);
    try {
      const next = !freeShippingEnabled;
      await cmsService.updateSettings({ free_shipping_enabled: String(next) });
      await onRefreshHomepage?.();
      setNotice(
        next
          ? 'FREE SHIPPING is now ENABLED (0₫ delivery fee on checkout).'
          : 'FREE SHIPPING disabled (standard delivery fees restored).'
      );
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update free shipping setting.'
          : 'Failed to update free shipping setting.'
      );
    } finally {
      setTogglingFreeShipping(false);
    }
  };

  const handleToggleCheckoutEnabled = async () => {
    setTogglingCheckout(true);
    setError(null);
    setNotice(null);
    try {
      const next = !checkoutEnabled;
      await cmsService.updateSettings({ [CHECKOUT_ENABLED_SETTING_KEY]: String(next) });
      await onRefreshHomepage?.();
      setNotice(
        next
          ? 'WEBSITE CHECKOUT is now ON — customers can add to bag and checkout online.'
          : 'WEBSITE CHECKOUT is now OFF — cart/checkout hidden; storefront switched to Instagram DM ordering (auto-copy product info).'
      );
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update website checkout mode.'
          : 'Failed to update website checkout mode.'
      );
    } finally {
      setTogglingCheckout(false);
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [openDropdown, setOpenDropdown] = useState<'status' | 'channel' | null>(null);
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [modalPreselectedUser, setModalPreselectedUser] = useState<AccountDto | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkBusyLabel, setBulkBusyLabel] = useState<string | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  useEffect(() => {
    if (!preselectedUser) return;
    setModalPreselectedUser(preselectedUser);
    setShowCreateModal(true);
    onClearPreselectedUser();
  }, [preselectedUser, onClearPreselectedUser]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesSource =
        sourceFilter === 'ALL' || o.orderSource.toUpperCase() === sourceFilter;
      const matchesStatus =
        statusFilter === 'ALL' || o.status.toUpperCase() === statusFilter;
      if (!matchesSource || !matchesStatus) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.recipientName.toLowerCase().includes(q) ||
        o.recipientPhone.toLowerCase().includes(q) ||
        (o.userEmail || '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        (o.note || '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, sourceFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedOrderIds([]);
  }, [searchQuery, sourceFilter, statusFilter, pageSize]);

  useEffect(() => {
    setSelectedOrderIds([]);
  }, [currentPage]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safeOrderPage = Math.min(currentPage, totalOrderPages);
  const paginatedOrders = useMemo(() => {
    const start = (safeOrderPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, safeOrderPage, pageSize]);

  const visibleOrderIds = useMemo(() => paginatedOrders.map((o) => o.id), [paginatedOrders]);
  const allVisibleOrdersSelected =
    visibleOrderIds.length > 0 && visibleOrderIds.every((id) => selectedOrderIds.includes(id));

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedOrderIds.includes(o.id)),
    [orders, selectedOrderIds]
  );

  const runBulkOrders = async (
    targetOrders: OrderDto[],
    actionLabel: string,
    worker: (order: OrderDto) => Promise<unknown>
  ) => {
    if (targetOrders.length === 0) return;
    setBulkBusy(true);
    setBulkBusyLabel(`${actionLabel} (${targetOrders.length})...`);
    setError(null);
    setNotice(null);
    let succeeded = 0;
    const failures: string[] = [];
    for (const order of targetOrders) {
      try {
        await worker(order);
        succeeded += 1;
      } catch (err) {
        failures.push(
          axios.isAxiosError(err) ? err.response?.data?.message || order.orderCode : order.orderCode
        );
      }
    }
    setBulkBusy(false);
    setBulkBusyLabel(undefined);
    setSelectedOrderIds([]);
    await onRefresh();
    if (failures.length === 0) {
      setNotice(`${actionLabel}: completed ${succeeded}/${targetOrders.length} orders.`);
    } else {
      setError(
        `${actionLabel}: ${succeeded}/${targetOrders.length} succeeded, ${failures.length} failed (${failures[0]}).`
      );
    }
  };

  const orderBulkActions = useMemo<BulkActionItem[]>(() => {
    if (selectedOrders.length === 0) return [];
    const actions: BulkActionItem[] = [];
    const count = selectedOrders.length;
    const codePreview = selectedOrders
      .slice(0, 5)
      .map((o) => o.orderCode)
      .join(', ');
    const codeSuffix = count > 5 ? ` (+${count - 5} more)` : '';

    const uniqueStatuses = Array.from(new Set(selectedOrders.map((o) => o.status.toUpperCase())));
    if (uniqueStatuses.length === 1) {
      const nextStep = NEXT_STATUS_RULE[uniqueStatuses[0]];
      if (nextStep) {
        actions.push({
          id: `advance-${nextStep.next}`,
          label: `→ ${nextStep.label} (${count})`,
          tone: nextStep.next === 'DELIVERED' ? 'success' : 'primary',
          confirmTitle: `UPDATE ${count} ORDERS TO ${nextStep.next}?`,
          confirmMessage: `Selected orders: ${codePreview}${codeSuffix}.`,
          onExecute: () =>
            runBulkOrders(selectedOrders, `Set ${nextStep.next}`, (o) =>
              adminService.updateOrderStatus(o.id, nextStep.next)
            ),
        });
      }
    }

    if (
      selectedOrders.every((o) => {
        const st = o.status.toUpperCase();
        return st !== 'DELIVERED' && st !== 'CANCELLED';
      })
    ) {
      actions.push({
        id: 'cancel-orders',
        label: `CANCEL ORDERS (${count})`,
        tone: 'warning',
        confirmTitle: `CANCEL ${count} SELECTED ORDERS?`,
        confirmMessage: `These orders will be marked as CANCELLED: ${codePreview}${codeSuffix}.`,
        onExecute: () =>
          runBulkOrders(selectedOrders, 'Cancel orders', (o) =>
            adminService.updateOrderStatus(o.id, 'CANCELLED')
          ),
      });
    }

    if (isAdmin) {
      actions.push({
        id: 'delete-orders',
        label: `DELETE ORDERS (${count})`,
        tone: 'danger',
        confirmTitle: `PERMANENTLY DELETE ${count} ORDERS?`,
        confirmMessage: `This permanently deletes ${codePreview}${codeSuffix} from the database. This cannot be undone.`,
        requireTypedConfirm: 'DELETE',
        onExecute: () =>
          runBulkOrders(selectedOrders, 'Delete orders', (o) => adminService.deleteOrder(o.id)),
      });
    }

    return actions;
  }, [selectedOrders, isAdmin]);

  const handleOpenNewOrder = () => {
    setModalPreselectedUser(null);
    setError(null);
    setShowCreateModal(true);
  };

  const handleStatusChange = async (orderId: number, status: string) => {
    setError(null);
    setNotice(null);
    try {
      const updated = await adminService.updateOrderStatus(orderId, status);
      setNotice(`Order ${updated.orderCode} updated to ${updated.status}.`);
      await onRefresh();
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update status.'
          : 'Failed to update status.'
      );
    }
  };

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-black pb-3">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
            ORDERS ({filteredOrders.length})
          </h2>
          <p className="font-mono text-[11px] uppercase text-[#555555] mt-1">
            WEBSITE CHECKOUTS, REGISTERED MEMBERS &amp; INSTAGRAM / MANUAL ORDERS
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            disabled={togglingCheckout}
            onClick={handleToggleCheckoutEnabled}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 ${
              checkoutEnabled
                ? 'bg-black text-white border-black hover:bg-[#222222]'
                : 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
            }`}
          >
            <ShoppingBag size={14} aria-hidden="true" />
            <span>
              {togglingCheckout
                ? 'SAVING...'
                : checkoutEnabled
                  ? 'WEBSITE CHECKOUT: ON'
                  : 'WEBSITE CHECKOUT: OFF (IG DM)'}
            </span>
          </button>

          <button
            type="button"
            disabled={togglingFreeShipping}
            onClick={handleToggleFreeShipping}
            className={`inline-flex items-center gap-1.5 border border-black px-3.5 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer transition-colors disabled:opacity-50 ${
              freeShippingEnabled
                ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                : 'bg-white text-black hover:bg-[#F4F4F4]'
            }`}
          >
            <Truck size={14} aria-hidden="true" />
            <span>
              {togglingFreeShipping
                ? 'SAVING...'
                : freeShippingEnabled
                  ? 'FREE SHIPPING: ON (0₫)'
                  : 'FREE SHIPPING: OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowInventoryModal(true)}
            className="inline-flex items-center gap-1.5 border border-black bg-white text-black px-3.5 py-2.5 font-mono text-xs font-bold uppercase hover:bg-black hover:text-white cursor-pointer transition-colors"
          >
            <Boxes size={14} aria-hidden="true" />
            <span>INVENTORY</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNewOrder}
            className="bg-black text-white px-4 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer"
          >
            + CREATE ORDER (USER / IG GUEST)
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-4 border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Delivery Time & Pre-Order Lead Time Configuration */}
      <div className="mt-4 border border-black bg-[#FAF9F6] px-4 py-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555]">
              DELIVERY TIME (DAYS)
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="number"
                min={1}
                max={60}
                value={stdMinDays}
                onChange={(e) => setStdMinDays(e.target.value)}
                aria-label="Standard delivery minimum days"
                className="w-16 border border-black bg-white px-2 py-1 font-mono text-xs"
              />
              <span className="font-mono text-xs">–</span>
              <input
                type="number"
                min={1}
                max={60}
                value={stdMaxDays}
                onChange={(e) => setStdMaxDays(e.target.value)}
                aria-label="Standard delivery maximum days"
                className="w-16 border border-black bg-white px-2 py-1 font-mono text-xs"
              />
              <span className="font-mono text-[10px] text-[#555555] uppercase">STANDARD</span>
            </div>
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#9E3E24]">
              PRE-ORDER EXTRA (+DAYS)
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="font-mono text-xs font-bold">+</span>
              <input
                type="number"
                min={1}
                max={90}
                value={preOrderExtraDays}
                onChange={(e) => setPreOrderExtraDays(e.target.value)}
                aria-label="Pre-order extra days"
                className="w-16 border border-black bg-white px-2 py-1 font-mono text-xs"
              />
              <span className="font-mono text-[10px] text-[#555555] uppercase">DAYS ADDED</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={savingDelivery}
          onClick={handleSaveDeliveryTime}
          className="border border-black bg-black text-white px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer disabled:opacity-50"
        >
          {savingDelivery ? 'SAVING...' : 'SAVE DELIVERY TIME'}
        </button>
      </div>

      {/* Admin Paid-Order Alert Email Configuration */}
      <div className="mt-3 border border-black bg-[#FAF9F6] px-4 py-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex-1 min-w-[240px]">
          <label
            htmlFor="admin-paid-notify-email"
            className="block font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555]"
          >
            PAID ORDER ALERT EMAIL (SEPARATE MULTIPLE WITH COMMA)
          </label>
          <input
            id="admin-paid-notify-email"
            type="text"
            value={paidNotifyEmail}
            onChange={(e) => setPaidNotifyEmail(e.target.value)}
            placeholder="nbamoxic@gmail.com"
            className="mt-1 w-full max-w-md border border-black bg-white px-2.5 py-1.5 font-mono text-xs text-black"
          />
        </div>
        <button
          type="button"
          disabled={savingNotifyEmail}
          onClick={handleSavePaidNotifyEmail}
          className="border border-black bg-black text-white px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer disabled:opacity-50"
        >
          {savingNotifyEmail ? 'SAVING...' : 'SAVE ALERT EMAIL'}
        </button>
      </div>

      {/* Search, Channel & Status Filters */}
      <div ref={filterBarRef} className="mt-5 flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="SEARCH CODE, NAME, PHONE, STATUS..."
          aria-label="Search orders by code, name, phone, email, or status"
          className="border border-black bg-[#F4F4F4] px-3 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676] w-72"
        />

        {/* Colored Status Filter Dropdown */}
        <div className="relative">
          <button
            type="button"
            aria-label="Filter orders by status"
            aria-haspopup="listbox"
            aria-expanded={openDropdown === 'status'}
            onClick={() => setOpenDropdown((prev) => (prev === 'status' ? null : 'status'))}
            className={`inline-flex items-center justify-between gap-2.5 min-w-[152px] border px-3 py-2 font-mono text-xs font-bold uppercase cursor-pointer transition-colors ${
              statusFilter === 'ALL'
                ? 'border-black bg-white text-black hover:bg-[#F4F4F4]'
                : getOrderStatusBadgeClass(statusFilter)
            }`}
          >
            <span>{statusFilter === 'ALL' ? 'ALL STATUSES' : statusFilter}</span>
            <ChevronDown
              size={14}
              className={`transition-transform ${openDropdown === 'status' ? 'rotate-180' : ''}`}
            />
          </button>
          {openDropdown === 'status' && (
            <div
              role="listbox"
              aria-label="Status filter options"
              className="absolute left-0 top-full mt-1 z-30 min-w-full border border-black bg-white divide-y divide-black/10"
            >
              <button
                type="button"
                role="option"
                aria-selected={statusFilter === 'ALL'}
                onClick={() => {
                  setStatusFilter('ALL');
                  setOpenDropdown(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white text-black hover:bg-[#F4F4F4] font-mono text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap"
              >
                <span>ALL STATUSES</span>
                {statusFilter === 'ALL' && <Check size={12} />}
              </button>
              {ORDER_STATUSES.map((st) => {
                const isSelected = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setStatusFilter(st);
                      setOpenDropdown(null);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 font-mono text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap hover:brightness-95 ${getOrderStatusBadgeClass(st)} border-0`}
                  >
                    <span>{st}</span>
                    {isSelected && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Colored Channel Filter Dropdown */}
        <div className="relative">
          <button
            type="button"
            aria-label="Filter orders by channel"
            aria-haspopup="listbox"
            aria-expanded={openDropdown === 'channel'}
            onClick={() => setOpenDropdown((prev) => (prev === 'channel' ? null : 'channel'))}
            style={
              sourceFilter === 'ALL'
                ? undefined
                : getPlatformColorTheme(sourceFilter).badgeStyle
            }
            className={`inline-flex items-center justify-between gap-2.5 min-w-[156px] border px-3 py-2 font-mono text-xs font-bold uppercase cursor-pointer transition-colors ${
              sourceFilter === 'ALL'
                ? 'border-black bg-white text-black hover:bg-[#F4F4F4]'
                : ''
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {sourceFilter !== 'ALL' && (
                <span
                  className="inline-block w-2 h-2 rounded-full shrink-0"
                  style={{ background: getPlatformColorTheme(sourceFilter).barBackground }}
                />
              )}
              {sourceFilter === 'ALL' ? 'ALL CHANNELS' : sourceFilter}
            </span>
            <ChevronDown
              size={14}
              className={`transition-transform ${openDropdown === 'channel' ? 'rotate-180' : ''}`}
            />
          </button>
          {openDropdown === 'channel' && (
            <div
              role="listbox"
              aria-label="Channel filter options"
              className="absolute left-0 top-full mt-1 z-30 min-w-full border border-black bg-white divide-y divide-black/10"
            >
              <button
                type="button"
                role="option"
                aria-selected={sourceFilter === 'ALL'}
                onClick={() => {
                  setSourceFilter('ALL');
                  setOpenDropdown(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white text-black hover:bg-[#F4F4F4] font-mono text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap"
              >
                <span>ALL CHANNELS</span>
                {sourceFilter === 'ALL' && <Check size={12} />}
              </button>
              {platforms.map((s) => {
                const isSelected = sourceFilter === s;
                const theme = getPlatformColorTheme(s);
                return (
                  <button
                    key={s}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSourceFilter(s);
                      setOpenDropdown(null);
                    }}
                    style={{
                      backgroundColor: theme.badgeStyle.backgroundColor,
                      color: theme.badgeStyle.color,
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 font-mono text-[11px] font-bold uppercase cursor-pointer whitespace-nowrap hover:brightness-95"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block w-2 h-2 rounded-full shrink-0"
                        style={{ background: theme.barBackground }}
                      />
                      {s}
                    </span>
                    {isSelected && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(searchQuery || sourceFilter !== 'ALL' || statusFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSourceFilter('ALL');
              setStatusFilter('ALL');
              setOpenDropdown(null);
            }}
            className="border border-black px-3 py-2 font-mono text-xs uppercase hover:bg-black hover:text-white cursor-pointer transition-colors"
          >
            RESET
          </button>
        )}
      </div>

      {/* Orders Table */}
      <div className="mt-5">
        <AdminBulkActionBar
          selectedCount={selectedOrders.length}
          itemLabel={selectedOrders.length === 1 ? 'ORDER' : 'ORDERS'}
          actions={orderBulkActions}
          onClear={() => setSelectedOrderIds([])}
          busy={bulkBusy}
          busyLabel={bulkBusyLabel}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-black text-left text-xs">
          <thead className="bg-[#F4F4F4] font-mono uppercase">
            <tr>
              <th className="border border-black p-2.5 w-10 text-center">
                <input
                  type="checkbox"
                  checked={allVisibleOrdersSelected}
                  onChange={() =>
                    setSelectedOrderIds(allVisibleOrdersSelected ? [] : visibleOrderIds)
                  }
                  aria-label="Select all visible orders"
                  className="w-4 h-4 accent-black cursor-pointer align-middle"
                />
              </th>
              <th className="border border-black p-2.5 w-[15%] whitespace-nowrap">Code</th>
              <th className="border border-black p-2.5 w-[21%]">Customer / Phone</th>
              <th className="border border-black p-2.5 w-[31%]">Items</th>
              <th className="border border-black p-2.5 w-[13%] whitespace-nowrap">Total</th>
              <th className="border border-black p-2.5 w-[18%] whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-black p-8 text-center font-mono text-[#555555] uppercase"
                >
                  NO ORDERS FOUND
                </td>
              </tr>
            ) : (
              paginatedOrders.map((o) => {
                const statusUpper = o.status.toUpperCase();
                const nextStep = NEXT_STATUS_RULE[statusUpper];
                const isChecked = selectedOrderIds.includes(o.id);
                return (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedOrderId(o.id)}
                    className={`hover:bg-[#F4F3EF] cursor-pointer transition-colors ${
                      isChecked ? 'bg-[#FAF8F2]' : ''
                    }`}
                  >
                    <td
                      className="border border-black p-2.5 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() =>
                          setSelectedOrderIds((prev) =>
                            prev.includes(o.id)
                              ? prev.filter((id) => id !== o.id)
                              : [...prev, o.id]
                          )
                        }
                        aria-label={`Select order ${o.orderCode}`}
                        className="w-4 h-4 accent-black cursor-pointer align-middle"
                      />
                    </td>
                    <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="underline-offset-2 hover:underline">{o.orderCode}</span>
                        {o.resized && (
                          <span className="border border-amber-700 bg-amber-100 text-amber-900 px-1 py-0.5 text-[9px] font-bold uppercase">
                            RESIZED
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-normal text-[#555555]">
                        {new Date(o.createdAt).toLocaleDateString('vi-VN')}
                      </div>
                    </td>
                    <td className="border border-black p-2.5">
                      <div className="font-bold">{o.recipientName}</div>
                      <div className="font-mono text-[11px] text-[#555555]">
                        {o.recipientPhone}
                      </div>
                      <div className="text-[11px] text-[#555555] truncate max-w-[220px]">
                        {o.shippingAddress}
                      </div>
                    </td>
                    <td className="border border-black p-2.5 font-mono text-[11px] space-y-1">
                      {o.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-baseline justify-between gap-3"
                        >
                          <span className="font-sans font-semibold text-black">
                            {item.productName}{' '}
                            <span className="font-mono text-[10px] text-[#555555]">
                              ({item.size})
                            </span>
                          </span>
                          <span className="text-[#555555] whitespace-nowrap shrink-0">
                            {formatVND(item.unitPriceVnd)} × {item.quantity}
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                      {formatVND(o.totalVnd)}
                    </td>
                    <td className="border border-black p-2.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`inline-block px-2.5 py-1 font-mono text-[10px] font-bold uppercase border ${getOrderStatusBadgeClass(statusUpper)}`}
                        >
                          {statusUpper}
                        </span>
                        {nextStep && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStatusChange(o.id, nextStep.next);
                            }}
                            className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer ${getOrderStatusActionButtonClass(nextStep.next)}`}
                          >
                            → {nextStep.label}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        totalItems={filteredOrders.length}
        currentPage={safeOrderPage}
        pageSize={pageSize}
        itemLabel="ORDERS"
        onPageChange={setCurrentPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <AdminOrderDetailModal
        order={orders.find((o) => o.id === selectedOrderId) || null}
        products={products}
        onClose={() => setSelectedOrderId(null)}
        onUpdated={(_updated, msg) => {
          setNotice(msg);
          onRefresh();
        }}
        onDeleted={(_orderId, orderCode) => {
          setSelectedOrderId(null);
          setNotice(`Order ${orderCode} permanently deleted.`);
          onRefresh();
        }}
      />

      <AdminInventoryModal
        isOpen={showInventoryModal}
        onClose={() => setShowInventoryModal(false)}
      />

      <CreateOrderModal
        isOpen={showCreateModal}
        accounts={accounts}
        products={products}
        platforms={platforms}
        preselectedUser={modalPreselectedUser}
        onClose={() => setShowCreateModal(false)}
        onCreated={async (created) => {
          setShowCreateModal(false);
          setNotice(`Created order ${created.orderCode} (${created.orderSource}).`);
          await onRefresh();
        }}
      />
    </div>
  );
}
