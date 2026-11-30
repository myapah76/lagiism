import axios from 'axios';
import { AlertTriangle, Check, ChevronDown, Plus, Search, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { adminService } from '../../services/admin.service';
import { AccountDto, OrderDto, ProductDto } from '../../types/api';
import {
  getOrderStatusActionButtonClass,
  getOrderStatusBadgeClass,
} from '../../utils/orderStatus';
import { getPlatformColorTheme } from '../../utils/platformColors';
import { formatVND } from '../../utils/storeLogic';
import { AdminOrderDetailModal, NEXT_STATUS_RULE } from './AdminOrderDetailModal';

interface AdminOrdersPanelProps {
  orders: OrderDto[];
  accounts: AccountDto[];
  products: ProductDto[];
  platforms?: string[];
  preselectedUser?: AccountDto | null;
  onClearPreselectedUser: () => void;
  onRefresh: () => Promise<void>;
}

interface DraftOrderItem {
  productId: number;
  size: string;
  quantity: number;
}

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];
const DEFAULT_ORDER_SOURCES = ['WEBSITE', 'INSTAGRAM'];

export function AdminOrdersPanel({
  orders,
  accounts,
  products,
  platforms = DEFAULT_ORDER_SOURCES,
  preselectedUser,
  onClearPreselectedUser,
  onRefresh,
}: AdminOrdersPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [openDropdown, setOpenDropdown] = useState<'status' | 'channel' | null>(null);
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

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
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const [customerMode, setCustomerMode] = useState<'USER' | 'GUEST'>('GUEST');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [orderSource, setOrderSource] = useState('INSTAGRAM');
  const [paymentMethod, setPaymentMethod] = useState<'BANK' | 'COD'>('BANK');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [note, setNote] = useState('');
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initDefaultItem = () => {
    setItemSearchQuery('');
    setUserSearchQuery('');
    setDraftItems([]);
  };

  const selectedAccount = useMemo(
    () => accounts.find((acc) => String(acc.id) === selectedUserId) || null,
    [accounts, selectedUserId]
  );

  const missingUserFields = useMemo(() => {
    if (!selectedAccount) return [] as string[];
    const missing: string[] = [];
    if (!selectedAccount.phone?.trim()) missing.push('Phone');
    if (!selectedAccount.defaultAddress?.trim()) missing.push('Shipping Address');
    if (!selectedAccount.defaultCity?.trim()) missing.push('City');
    return missing;
  }, [selectedAccount]);

  const searchableUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    const list = q
      ? accounts.filter(
        (u) =>
          u.fullName.toLowerCase().includes(q) ||
          (u.phone || '').toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
      : accounts;
    return list.slice(0, 8);
  }, [accounts, userSearchQuery]);

  const searchableProducts = useMemo(() => {
    const q = itemSearchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.nameVi || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryCode.toLowerCase().includes(q)
    );
  }, [products, itemSearchQuery]);

  const handleAddProductToDraft = (product: ProductDto) => {
    setDraftItems((prev) => [...prev, { productId: product.id, size: '', quantity: 1 }]);
  };

  // Auto-open modal when jumped from Users tab "+ ORDER"
  useEffect(() => {
    if (!preselectedUser) return;
    setCustomerMode('USER');
    setSelectedUserId(String(preselectedUser.id));
    setOrderSource('INSTAGRAM');
    setRecipientName(preselectedUser.fullName || '');
    setRecipientPhone(preselectedUser.phone || '');
    setShippingAddress(preselectedUser.defaultAddress || '');
    setShippingCity(preselectedUser.defaultCity || '');
    setNote('');
    setError(null);
    initDefaultItem();
    setShowCreateModal(true);
    onClearPreselectedUser();
  }, [preselectedUser]);

  useEffect(() => {
    if (!showCreateModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreateModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showCreateModal]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesSource =
        sourceFilter === 'ALL' || o.orderSource.toUpperCase() === sourceFilter;
      if (!matchesSource) return false;
      const matchesStatus =
        statusFilter === 'ALL' || o.status.toUpperCase() === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.recipientName.toLowerCase().includes(q) ||
        o.recipientPhone.toLowerCase().includes(q) ||
        (o.userEmail || '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, sourceFilter, statusFilter]);

  const draftTotal = useMemo(() => {
    return draftItems.reduce((sum, item) => {
      const p = products.find((prod) => prod.id === item.productId);
      return sum + (p ? p.priceVnd * item.quantity : 0);
    }, 0);
  }, [draftItems, products]);

  const handleSelectUserDropdown = (userIdStr: string) => {
    setSelectedUserId(userIdStr);
    const u = accounts.find((acc) => String(acc.id) === userIdStr);
    if (u) {
      setRecipientName(u.fullName || '');
      setRecipientPhone(u.phone || '');
      setShippingAddress(u.defaultAddress || '');
      setShippingCity(u.defaultCity || '');
    }
  };

  const handleOpenNewOrder = () => {
    setCustomerMode('GUEST');
    setSelectedUserId('');
    setOrderSource('INSTAGRAM');
    setPaymentMethod('BANK');
    setRecipientName('');
    setRecipientPhone('');
    setShippingAddress('');
    setShippingCity('');
    setNote('');
    setError(null);
    initDefaultItem();
    setShowCreateModal(true);
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (customerMode === 'USER' && !selectedUserId) {
      setError('Please search and select a registered user first.');
      return;
    }

    if (draftItems.length === 0) {
      setError('Add at least one product to the order.');
      return;
    }

    if (draftItems.some((item) => !item.size)) {
      setError('Please select a size for every item before creating the order.');
      return;
    }

    const mappedItems = draftItems
      .map((di) => {
        const p = products.find((prod) => prod.id === di.productId);
        if (!p) return null;
        return {
          productSlug: p.slug,
          productName: p.name,
          size: di.size,
          colorName: p.colorName,
          unitPriceVnd: p.priceVnd,
          quantity: di.quantity,
          imageUrl: p.imageUrl,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    setSaving(true);
    try {
      const created = await adminService.createOrder({
        userId: customerMode === 'USER' && selectedUserId ? Number(selectedUserId) : null,
        orderSource,
        paymentMethod,
        status: 'CONFIRMED',
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingCity: shippingCity.trim() || undefined,
        note: note.trim() || undefined,
        items: mappedItems,
      });
      setShowCreateModal(false);
      setNotice(`Created order ${created.orderCode} (${created.orderSource}).`);
      await onRefresh();
    } catch (err) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to create order.'
          : 'Failed to create order.'
      );
    } finally {
      setSaving(false);
    }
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

        <button
          type="button"
          onClick={handleOpenNewOrder}
          className="bg-black text-white px-4 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer self-start lg:self-auto"
        >
          + CREATE ORDER (USER / IG GUEST)
        </button>
      </div>

      {notice && (
        <div className="mt-4 border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
          {notice}
        </div>
      )}
      {error && !showCreateModal && (
        <div className="mt-4 border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
          {error}
        </div>
      )}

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
      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse border border-black text-left text-xs">
          <thead className="bg-[#F4F4F4] font-mono uppercase">
            <tr>
              <th className="border border-black p-2.5 w-[15%] whitespace-nowrap">Code</th>
              <th className="border border-black p-2.5 w-[20%]">Customer / Phone</th>
              <th className="border border-black p-2.5 w-[27%]">Items</th>
              <th className="border border-black p-2.5 w-[13%] whitespace-nowrap">Total</th>
              <th className="border border-black p-2.5 w-[18%] whitespace-nowrap">Status</th>
              <th className="border border-black p-2.5 w-[7%] whitespace-nowrap text-right">Details</th>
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
              filteredOrders.map((o) => {
                const statusUpper = o.status.toUpperCase();
                const nextStep = NEXT_STATUS_RULE[statusUpper];
                return (
                  <tr key={o.id} className="hover:bg-[#FAFAFA]">
                    <td className="border border-black p-2.5 font-mono font-bold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(o.id)}
                        className="hover:underline cursor-pointer text-left"
                      >
                        {o.orderCode}
                      </button>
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
                            onClick={() => handleStatusChange(o.id, nextStep.next)}
                            className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer ${getOrderStatusActionButtonClass(nextStep.next)}`}
                          >
                            → {nextStep.label}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="border border-black p-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(o.id)}
                        className="border border-black bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors cursor-pointer"
                      >
                        DETAILS
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Order Details Modal (Tracking, Free Status Override with Rules, Cancel Confirmation) */}
      <AdminOrderDetailModal
        order={orders.find((o) => o.id === selectedOrderId) || null}
        onClose={() => setSelectedOrderId(null)}
        onUpdated={(_updated, msg) => {
          setNotice(msg);
          onRefresh();
        }}
      />

      {/* Blurred Popup Modal for Creating Order (User OR Non-User / Instagram) */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-2xl bg-white text-black border border-black p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              aria-label="Close create order modal"
              className="absolute top-4 right-4 p-1.5 border border-transparent hover:border-black cursor-pointer"
            >
              <X size={18} />
            </button>

            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555]">
              LAGIISM // MANUAL ORDER ENTRY
            </p>
            <h3 className="text-xl font-black uppercase tracking-[-0.03em] mt-1">
              CREATE ORDER
            </h3>

            {/* Toggle Registered User vs Guest / Instagram Non-User */}
            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                type="button"
                onClick={() => {
                  setCustomerMode('GUEST');
                  setSelectedUserId('');
                }}
                className={`py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${customerMode === 'GUEST'
                  ? 'bg-black text-white'
                  : 'bg-white text-black'
                  }`}
              >
                NON-USER / INSTAGRAM GUEST
              </button>
              <button
                type="button"
                onClick={() => setCustomerMode('USER')}
                className={`py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${customerMode === 'USER'
                  ? 'bg-black text-white'
                  : 'bg-white text-black'
                  }`}
              >
                REGISTERED USER
              </button>
            </div>

            {error && (
              <div className="mt-4 border border-red-700 bg-red-50 px-3 py-2 font-mono text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="mt-5 space-y-4">
              {customerMode === 'USER' && (
                <div className="border border-black p-3 space-y-2.5 bg-[#FAFAFA]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase">
                      SEARCH REGISTERED USER
                    </span>
                    {selectedAccount && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUserId('');
                          setUserSearchQuery('');
                        }}
                        className="font-mono text-[10px] font-bold uppercase underline cursor-pointer"
                      >
                        CHANGE USER
                      </button>
                    )}
                  </div>

                  {selectedAccount ? (
                    <div className="border border-black bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold uppercase">
                          {selectedAccount.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-[#555555]">
                          {selectedAccount.phone || 'NO PHONE SAVED'} · {selectedAccount.email}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-bold uppercase bg-black text-white px-2 py-0.5">
                        SELECTED
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search
                          size={13}
                          aria-hidden="true"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#555555] pointer-events-none"
                        />
                        <input
                          type="text"
                          value={userSearchQuery}
                          onChange={(e) => setUserSearchQuery(e.target.value)}
                          placeholder="SEARCH BY NAME OR PHONE..."
                          aria-label="Search registered users by name or phone"
                          className="w-full border border-black bg-white pl-8 pr-3 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676]"
                        />
                      </div>

                      <div className="max-h-36 overflow-y-auto border border-[#D4D2CA] bg-white divide-y divide-[#E0E0E0]">
                        {searchableUsers.length === 0 ? (
                          <div className="p-3 text-center font-mono text-[11px] uppercase text-[#555555]">
                            NO USERS MATCH &ldquo;{userSearchQuery}&rdquo;
                          </div>
                        ) : (
                          searchableUsers.map((u) => (
                            <div
                              key={u.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#F4F4F4]"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold uppercase truncate">
                                  {u.fullName}
                                </div>
                                <div className="font-mono text-[10px] text-[#555555] truncate">
                                  {u.phone || 'NO PHONE'} · {u.email}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleSelectUserDropdown(String(u.id))}
                                className="bg-black text-white px-2.5 py-1 font-mono text-[10px] font-bold uppercase hover:bg-[#222222] shrink-0 cursor-pointer"
                              >
                                SELECT
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Order Channel
                  </label>
                  <select
                    value={orderSource}
                    onChange={(e) => setOrderSource(e.target.value)}
                    className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
                  >
                    {platforms.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as 'BANK' | 'COD')}
                    className="w-full border border-black bg-white px-2.5 py-2 text-xs font-mono"
                  >
                    <option value="BANK">BANK TRANSFER</option>
                    <option value="COD">COD (CASH ON DELIVERY)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Recipient Name
                  </label>
                  <input
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full border border-black px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Phone Number
                  </label>
                  <input
                    required
                    type="tel"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="0901 234 567"
                    className="w-full border border-black px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    Shipping Address
                  </label>
                  <input
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full border border-black px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase mb-1">
                    City / Province
                  </label>
                  <input
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="TP.HCM"
                    className="w-full border border-black px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Order Line Items with Product Search Picker */}
              <div className="border border-black p-3 space-y-3 bg-[#FAFAFA]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold uppercase">
                    ORDER ITEMS ({draftItems.reduce((sum, i) => sum + i.quantity, 0)})
                  </span>
                </div>

                {/* Search Products Before Adding */}
                <div className="relative">
                  <Search
                    size={13}
                    aria-hidden="true"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#555555] pointer-events-none"
                  />
                  <input
                    type="text"
                    value={itemSearchQuery}
                    onChange={(e) => setItemSearchQuery(e.target.value)}
                    placeholder="SEARCH PRODUCT BY NAME OR SKU TO ADD..."
                    aria-label="Search products by name or SKU to add to order"
                    className="w-full border border-black bg-white pl-8 pr-3 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676]"
                  />
                </div>

                {/* Search Results Quick-Add List */}
                <div className="max-h-40 overflow-y-auto border border-[#D4D2CA] bg-white divide-y divide-[#E0E0E0]">
                  {searchableProducts.length === 0 ? (
                    <div className="p-3 text-center font-mono text-[11px] uppercase text-[#555555]">
                      NO PRODUCTS MATCH &ldquo;{itemSearchQuery}&rdquo;
                    </div>
                  ) : (
                    searchableProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 hover:bg-[#F4F4F4]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.imageUrl && (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-8 h-10 object-cover border border-black shrink-0 bg-[#EAE8E1]"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold uppercase truncate">
                              {p.name}
                            </div>
                            <div className="font-mono text-[10px] text-[#555555]">
                              {p.sku} · {formatVND(p.priceVnd)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddProductToDraft(p)}
                          className="inline-flex items-center gap-1 bg-black text-white px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-[#222222] shrink-0 cursor-pointer"
                        >
                          <Plus size={11} aria-hidden="true" /> ADD
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Added Order Cart Items */}
                {draftItems.length === 0 ? (
                  <p className="font-mono text-[10px] uppercase text-[#555555] text-center py-2">
                    SEARCH AND CLICK + ADD TO ADD ITEMS TO THIS ORDER
                  </p>
                ) : (
                  <div className="space-y-2 pt-1 border-t border-[#D4D2CA]">
                    {draftItems.map((item, idx) => {
                      const prod = products.find((p) => p.id === item.productId);
                      const missingSize = !item.size;
                      return (
                        <div
                          key={`${item.productId}-${idx}`}
                          className="grid grid-cols-12 gap-2 items-center bg-white border border-black px-2 py-1.5"
                        >
                          <div className="col-span-5 min-w-0">
                            <div className="text-xs font-bold uppercase truncate">
                              {prod?.name || `Product #${item.productId}`}
                            </div>
                            <div className="font-mono text-[10px] text-[#555555]">
                              {prod ? formatVND(prod.priceVnd * item.quantity) : ''}
                            </div>
                          </div>
                          <select
                            required
                            value={item.size}
                            onChange={(e) =>
                              setDraftItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, size: e.target.value } : row
                                )
                              )
                            }
                            aria-label="Item size"
                            className={`col-span-3 border px-1.5 py-1 font-mono text-[11px] font-bold uppercase ${missingSize
                              ? 'border-red-700 bg-red-50 text-red-700'
                              : 'border-black bg-white text-black'
                              }`}
                          >
                            <option value="">SIZE *</option>
                            {(prod?.sizes && prod.sizes.length > 0
                              ? prod.sizes
                              : ['S', 'M', 'L', 'XL']
                            ).map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              setDraftItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, quantity: Math.max(1, Number(e.target.value)) }
                                    : row
                                )
                              )
                            }
                            aria-label="Item quantity"
                            className="col-span-2 border border-black bg-white px-1.5 py-1 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove item"
                            className="col-span-2 flex justify-center p-1.5 border border-black bg-white hover:bg-black hover:text-white cursor-pointer"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase mb-1">
                  Note (e.g. Instagram handle @username)
                </label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="IG DM @customer_handle — express delivery"
                  className="w-full border border-black px-2.5 py-2 text-xs"
                />
              </div>

              {customerMode === 'USER' && selectedAccount && missingUserFields.length > 0 && (
                <div
                  role="status"
                  className="flex items-start gap-2 border border-amber-500 bg-amber-50 px-3 py-2 font-mono text-[10px] text-amber-800"
                >
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                  <span>
                    Missing user profile info ({missingUserFields.join(', ')}) entered above will
                    be automatically saved to this user&apos;s account when the order is created.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-black">
                <div className="font-mono text-sm font-bold">
                  TOTAL: {formatVND(draftTotal)}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="border border-black px-4 py-2.5 font-mono text-xs uppercase cursor-pointer"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-black text-white px-6 py-2.5 font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'CREATING...' : 'CREATE ORDER'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
