import axios from 'axios';
import { AlertTriangle, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import worldCountries from 'world-countries';
import { adminService } from '../../../../services/admin.service';
import { voucherService } from '../../../../services/voucher.service';
import {
  AccountDto,
  OrderDto,
  ProductDto,
  VoucherCheckResponse,
  VoucherDto,
} from '../../../../types/api';
import { formatVND } from '../../../../utils/storeLogic';
import { AddressAutocomplete, VnLocation } from '../../../checkout/components/AddressAutocomplete';

interface DraftOrderItem {
  productId: number;
  size: string;
  quantityInput: string;
}

function parseDraftQty(raw: string): number {
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isNaN(n) || n < 0 ? 0 : n;
}

interface CreateOrderModalProps {
  isOpen: boolean;
  accounts: AccountDto[];
  products: ProductDto[];
  platforms: string[];
  preselectedUser?: AccountDto | null;
  onClose: () => void;
  onCreated: (created: OrderDto) => Promise<void>;
}

export function CreateOrderModal({
  isOpen,
  accounts,
  products,
  platforms,
  preselectedUser,
  onClose,
  onCreated,
}: CreateOrderModalProps) {
  const countryOptions = useMemo(() => {
    const mapped = worldCountries
      .map((c) => ({
        code: c.cca2,
        name: c.name.common,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const vn = mapped.find((c) => c.code === 'VN');
    const rest = mapped.filter((c) => c.code !== 'VN');
    return vn ? [vn, ...rest] : mapped;
  }, []);

  const [customerMode, setCustomerMode] = useState<'USER' | 'GUEST'>('GUEST');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [orderSource, setOrderSource] = useState('INSTAGRAM');
  const [paymentMethod, setPaymentMethod] = useState<'BANK' | 'COD'>('BANK');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [countryId, setCountryId] = useState<string>('VN');
  const [selectedLocation, setSelectedLocation] = useState<VnLocation | null>(null);
  const [savedUserCity, setSavedUserCity] = useState('');
  const [intlRegion, setIntlRegion] = useState('');
  const [addressResetKey, setAddressResetKey] = useState(0);
  const [shippingAddress, setShippingAddress] = useState('');
  const [note, setNote] = useState('');
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [availableVouchers, setAvailableVouchers] = useState<VoucherDto[]>([]);
  const [voucherInput, setVoucherInput] = useState('');
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherCheckResponse | null>(null);
  const [voucherMessage, setVoucherMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isVietnam = countryId === 'VN';
  const activeCountry = countryOptions.find((c) => c.code === countryId);

  useEffect(() => {
    if (!isOpen) return;
    if (preselectedUser) {
      setCustomerMode('USER');
      setSelectedUserId(String(preselectedUser.id));
      setOrderSource('INSTAGRAM');
      setPaymentMethod('BANK');
      setRecipientName(preselectedUser.fullName || '');
      setRecipientPhone(preselectedUser.phone || '');
      setCountryId('VN');
      setSelectedLocation(null);
      setSavedUserCity(preselectedUser.defaultCity || '');
      setIntlRegion('');
      setShippingAddress(preselectedUser.defaultAddress || '');
      setNote('');
    } else {
      setCustomerMode('GUEST');
      setSelectedUserId('');
      setOrderSource(platforms.includes('INSTAGRAM') ? 'INSTAGRAM' : platforms[0] || 'WEBSITE');
      setPaymentMethod('BANK');
      setRecipientName('');
      setRecipientPhone('');
      setCountryId('VN');
      setSelectedLocation(null);
      setSavedUserCity('');
      setIntlRegion('');
      setShippingAddress('');
      setNote('');
    }
    setAddressResetKey((k) => k + 1);
    setUserSearchQuery('');
    setItemSearchQuery('');
    setDraftItems([]);
    setVoucherInput('');
    setAppliedVoucher(null);
    setVoucherMessage(null);
    setError(null);
  }, [isOpen, preselectedUser, platforms]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    voucherService
      .listAdminVouchers()
      .then((list) => {
        if (active) setAvailableVouchers(list.filter((v) => v.active));
      })
      .catch(() => {
        if (active) setAvailableVouchers([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const selectedAccount = useMemo(
    () => accounts.find((acc) => String(acc.id) === selectedUserId) || null,
    [accounts, selectedUserId]
  );

  const missingUserFields = useMemo(() => {
    if (!selectedAccount) return [] as string[];
    const missing: string[] = [];
    if (!selectedAccount.phone?.trim()) missing.push('Phone');
    if (!selectedAccount.defaultAddress?.trim()) missing.push('Shipping Address');
    if (!selectedAccount.defaultCity?.trim()) missing.push('City / Province');
    return missing;
  }, [selectedAccount]);

  const searchableUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    const list = accounts.filter((acc) => {
      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        (acc.phone || '').toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q)
      );
    });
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

  const draftTotal = useMemo(() => {
    return draftItems.reduce((sum, item) => {
      const prod = products.find((p) => p.id === item.productId);
      const qty = parseDraftQty(item.quantityInput);
      return sum + (prod ? prod.priceVnd * qty : 0);
    }, 0);
  }, [draftItems, products]);

  const appliedDiscountVnd = appliedVoucher?.valid ? appliedVoucher.discountVnd : 0;
  const finalTotal = Math.max(0, draftTotal - appliedDiscountVnd);

  if (!isOpen) return null;

  const handleSelectUserDropdown = (userIdStr: string) => {
    setSelectedUserId(userIdStr);
    const acc = accounts.find((a) => String(a.id) === userIdStr);
    if (acc) {
      setRecipientName(acc.fullName || '');
      setRecipientPhone(acc.phone || '');
      setCountryId('VN');
      setSelectedLocation(null);
      setSavedUserCity(acc.defaultCity || '');
      setIntlRegion('');
      setAddressResetKey((k) => k + 1);
      setShippingAddress(acc.defaultAddress || '');
    }
  };

  const handleCountryChange = (code: string) => {
    setCountryId(code);
    setSelectedLocation(null);
    setSavedUserCity('');
    setIntlRegion('');
    setAddressResetKey((k) => k + 1);
  };

  const handleAddProductToDraft = (product: ProductDto) => {
    setDraftItems((prev) => [...prev, { productId: product.id, size: '', quantityInput: '0' }]);
    if (appliedVoucher) {
      setAppliedVoucher(null);
      setVoucherMessage(null);
    }
  };

  const handleApplyVoucher = async (codeToCheck: string) => {
    const trimmed = codeToCheck.trim().toUpperCase();
    if (!trimmed) {
      setVoucherMessage({ type: 'err', text: 'Enter a voucher code.' });
      return;
    }
    if (draftItems.length === 0) {
      setVoucherMessage({ type: 'err', text: 'Add at least one product before applying a voucher.' });
      return;
    }
    if (draftItems.some((item) => parseDraftQty(item.quantityInput) < 1)) {
      setVoucherMessage({ type: 'err', text: 'Enter quantity (at least 1) for every item first.' });
      return;
    }
    setVoucherInput(trimmed);
    setCheckingVoucher(true);
    setVoucherMessage(null);
    try {
      const itemsPayload = draftItems
        .map((di) => {
          const p = products.find((prod) => prod.id === di.productId);
          if (!p) return null;
          return {
            productSlug: p.slug,
            unitPriceVnd: p.priceVnd,
            quantity: parseDraftQty(di.quantityInput),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const res = await voucherService.checkVoucher({
        code: trimmed,
        items: itemsPayload,
      });
      if (res.valid) {
        setAppliedVoucher(res);
        setVoucherMessage({
          type: 'ok',
          text: `${res.code}: -${formatVND(res.discountVnd)} applied.`,
        });
      } else {
        setAppliedVoucher(null);
        setVoucherMessage({
          type: 'err',
          text: res.message || 'Voucher is not eligible for these items.',
        });
      }
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherMessage({
        type: 'err',
        text: axios.isAxiosError(err)
          ? err.response?.data?.message || 'Unable to verify voucher.'
          : 'Unable to verify voucher.',
      });
    } finally {
      setCheckingVoucher(false);
    }
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (customerMode === 'USER' && !selectedUserId) {
      setError('Please select a registered user or switch to Guest mode.');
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

    if (draftItems.some((item) => parseDraftQty(item.quantityInput) < 1)) {
      setError('Please enter a valid quantity (at least 1) for every item.');
      return;
    }

    if (isVietnam && !selectedLocation && !savedUserCity.trim()) {
      setError('Vui lòng chọn Tỉnh/Thành phố & Phường/Xã.');
      return;
    }

    if (!isVietnam && !intlRegion.trim()) {
      setError('Vui lòng nhập Thành phố / Bang / Mã bưu điện.');
      return;
    }

    const finalShippingCity = isVietnam
      ? selectedLocation?.label || savedUserCity.trim() || undefined
      : `${intlRegion.trim()}, ${activeCountry?.name || countryId}`;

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
          quantity: parseDraftQty(di.quantityInput),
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
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingCity: finalShippingCity,
        voucherCode: appliedVoucher?.valid ? appliedVoucher.code : undefined,
        note: note.trim() || undefined,
        items: mappedItems,
      });
      await onCreated(created);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-2xl bg-white text-black border border-black p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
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

        <div className="grid grid-cols-2 gap-2 mt-4">
          <button
            type="button"
            onClick={() => {
              setCustomerMode('GUEST');
              setSelectedUserId('');
            }}
            className={`py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${
              customerMode === 'GUEST' ? 'bg-black text-white' : 'bg-white text-black'
            }`}
          >
            NON-USER / INSTAGRAM GUEST
          </button>
          <button
            type="button"
            onClick={() => setCustomerMode('USER')}
            className={`py-2 font-mono text-xs font-bold uppercase border border-black cursor-pointer ${
              customerMode === 'USER' ? 'bg-black text-white' : 'bg-white text-black'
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
                    <div className="text-xs font-bold uppercase">{selectedAccount.fullName}</div>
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
                            <div className="text-xs font-bold uppercase truncate">{u.fullName}</div>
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
              <label className="block font-mono text-[10px] uppercase mb-1">Order Channel</label>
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
              <label className="block font-mono text-[10px] uppercase mb-1">Payment Method</label>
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
              <label className="block font-mono text-[10px] uppercase mb-1">Recipient Name</label>
              <input
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full border border-black px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">Phone Number</label>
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

          <div className="space-y-3">
            {/* Global Country Selector (same as CheckoutPage) */}
            <div>
              <label
                htmlFor="admin-co-country"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
              >
                Quốc gia / Khu vực <span className="text-red-700">*</span>
              </label>
              <select
                id="admin-co-country"
                value={countryId}
                onChange={(e) => handleCountryChange(e.target.value)}
                className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm font-medium text-[#111111] focus:outline-none cursor-pointer transition-colors"
              >
                {countryOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code === 'VN' ? 'Vietnam (Việt Nam)' : `${c.name} (${c.code})`}
                  </option>
                ))}
              </select>
            </div>

            {isVietnam ? (
              <>
                <div className="space-y-1.5">
                  <AddressAutocomplete
                    key={addressResetKey}
                    id="admin-co-region"
                    value={selectedLocation}
                    required={!savedUserCity.trim()}
                    onSelect={(loc) => {
                      setSelectedLocation(loc);
                      if (loc) setSavedUserCity('');
                    }}
                  />
                  {savedUserCity.trim() && !selectedLocation && (
                    <p className="font-mono text-[10px] text-[#555555]">
                      Khu vực đã lưu: <span className="text-black font-bold">{savedUserCity}</span>{' '}
                      (chọn Tỉnh/TP &amp; Phường/Xã ở trên nếu muốn thay đổi)
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="admin-co-street"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                  >
                    Địa chỉ, tên đường <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="admin-co-street"
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Nhập số nhà, tên đường (vd: 86 Thống Nhất)..."
                    className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none transition-colors"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="admin-co-street"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                  >
                    Địa chỉ, tên đường / Street Address <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="admin-co-street"
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Street address, apartment, suite..."
                    className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-co-intl-region"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                  >
                    Thành phố / Bang / Mã bưu điện <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="admin-co-intl-region"
                    type="text"
                    required
                    value={intlRegion}
                    onChange={(e) => setIntlRegion(e.target.value)}
                    placeholder="City, State/Province, Postal Code"
                    className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none transition-colors"
                  />
                </div>
              </>
            )}
          </div>

          <div className="border border-black p-3 space-y-3 bg-[#FAFAFA]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase">
                ORDER ITEMS ({draftItems.reduce((sum, i) => sum + parseDraftQty(i.quantityInput), 0)})
              </span>
            </div>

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
                        <div className="text-xs font-bold uppercase truncate">{p.name}</div>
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

            {draftItems.length === 0 ? (
              <p className="font-mono text-[10px] uppercase text-[#555555] text-center py-2">
                SEARCH AND CLICK + ADD TO ADD ITEMS TO THIS ORDER
              </p>
            ) : (
              <div className="space-y-2 pt-1 border-t border-[#D4D2CA]">
                {draftItems.map((item, idx) => {
                  const prod = products.find((p) => p.id === item.productId);
                  const missingSize = !item.size;
                  const parsedQty = parseDraftQty(item.quantityInput);
                  const invalidQty = parsedQty < 1;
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
                          {prod ? formatVND(prod.priceVnd * parsedQty) : ''}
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
                        className={`col-span-3 border px-1.5 py-1 font-mono text-[11px] font-bold uppercase ${
                          missingSize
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
                        type="text"
                        inputMode="numeric"
                        value={item.quantityInput}
                        placeholder="QTY *"
                        onFocus={(e) => {
                          if (e.target.value === '0') {
                            e.target.select();
                          }
                        }}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/[^0-9]/g, '');
                          const cleaned =
                            digitsOnly.length > 1 ? digitsOnly.replace(/^0+/, '') || '0' : digitsOnly;
                          setDraftItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantityInput: cleaned } : row
                            )
                          );
                          if (appliedVoucher) {
                            setAppliedVoucher(null);
                            setVoucherMessage(null);
                          }
                        }}
                        aria-label="Item quantity"
                        className={`col-span-2 border px-1.5 py-1 font-mono text-xs font-bold text-center ${
                          invalidQty
                            ? 'border-red-700 bg-red-50 text-red-700 placeholder:text-red-500'
                            : 'border-black bg-white text-black'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setDraftItems((prev) => prev.filter((_, i) => i !== idx));
                          if (appliedVoucher) {
                            setAppliedVoucher(null);
                            setVoucherMessage(null);
                          }
                        }}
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

          {/* Optional Voucher Selection */}
          <div className="border border-black p-3 space-y-2.5 bg-[#FAFAFA]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase">
                <Tag size={12} aria-hidden="true" />
                <span>VOUCHER (OPTIONAL)</span>
              </span>
              {appliedVoucher?.valid && (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedVoucher(null);
                    setVoucherInput('');
                    setVoucherMessage(null);
                  }}
                  className="font-mono text-[10px] font-bold uppercase underline text-red-700 cursor-pointer"
                >
                  REMOVE VOUCHER
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                placeholder="ENTER VOUCHER CODE (E.G. COMBO100K)..."
                aria-label="Voucher code"
                className="flex-1 border border-black bg-white px-2.5 py-2 font-mono text-xs uppercase text-black placeholder:text-[#767676]"
              />
              <button
                type="button"
                disabled={checkingVoucher}
                onClick={() => handleApplyVoucher(voucherInput)}
                className="bg-black text-white px-4 py-2 font-mono text-[11px] font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-50"
              >
                {checkingVoucher ? '...' : 'APPLY'}
              </button>
            </div>

            {availableVouchers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableVouchers.map((v) => {
                  const isApplied =
                    appliedVoucher?.valid &&
                    appliedVoucher.code.toUpperCase() === v.code.toUpperCase();
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={checkingVoucher}
                      onClick={() => handleApplyVoucher(v.code)}
                      className={`px-2.5 py-1 border font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                        isApplied
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-black/40 bg-white text-black hover:border-black'
                      }`}
                    >
                      {v.code} (
                      {v.discountType === 'PERCENT'
                        ? `-${v.discountValue}%`
                        : `-${formatVND(v.discountValue)}`}
                      )
                    </button>
                  );
                })}
              </div>
            )}

            {voucherMessage && (
              <p
                className={`font-mono text-[11px] ${
                  voucherMessage.type === 'ok' ? 'text-emerald-800' : 'text-red-700'
                }`}
              >
                {voucherMessage.text}
              </p>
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
                Missing user profile info ({missingUserFields.join(', ')}) entered above will be
                automatically saved to this user&apos;s account when the order is created.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-black">
            <div className="font-mono text-sm font-bold space-y-0.5">
              {appliedDiscountVnd > 0 && (
                <div className="text-[10px] font-normal text-emerald-800">
                  SUBTOTAL: {formatVND(draftTotal)} · VOUCHER ({appliedVoucher?.code}): -
                  {formatVND(appliedDiscountVnd)}
                </div>
              )}
              <div>TOTAL: {formatVND(finalTotal)}</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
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
  );
}
