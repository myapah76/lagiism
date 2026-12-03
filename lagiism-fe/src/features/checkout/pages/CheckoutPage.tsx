import axios from 'axios';
import { ArrowLeft, CheckCircle2, Lock, ShoppingBag, Truck } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import worldCountries from 'world-countries';
import { PaymentQrCard } from '../../payment/components/PaymentQrCard';
import { userService } from '../../../services/user.service';
import { useAuthStore } from '../../../stores/auth.store';
import { LocationSuggestionDto, OrderDto } from '../../../types/api';
import { BagItem } from '../../../types/store';
import { loadPersistedBag, savePersistedBag } from '../../../utils/bagStorage';
import { calculateBagSubtotal, formatVND } from '../../../utils/storeLogic';
import { AddressAutocomplete, VnLocation } from '../components/AddressAutocomplete';
import { StreetAddressAutocomplete } from '../components/StreetAddressAutocomplete';

type ShippingMethodId =
  | 'HCM_STANDARD'
  | 'HCM_EXPRESS'
  | 'NATIONWIDE_STANDARD'
  | 'INTERNATIONAL_EXPRESS';

interface ShippingOption {
  id: ShippingMethodId;
  label: string;
  subtitle: string;
  feeVnd: number;
}

const HCM_SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: 'HCM_STANDARD',
    label: 'Giao hàng tiêu chuẩn (Nội thành TP.HCM)',
    subtitle: 'Dự kiến 1–2 ngày làm việc',
    feeVnd: 25_000,
  },
  {
    id: 'HCM_EXPRESS',
    label: 'Giao hàng hỏa tốc (Nội thành TP.HCM)',
    subtitle: 'Giao nhanh trong ngày (2–4 giờ)',
    feeVnd: 40_000,
  },
];

const NATIONWIDE_SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: 'NATIONWIDE_STANDARD',
    label: 'Giao hàng tiêu chuẩn toàn quốc',
    subtitle: 'Dự kiến 2–4 ngày làm việc',
    feeVnd: 35_000,
  },
];

const INTERNATIONAL_SHIPPING_OPTIONS: ShippingOption[] = [
  {
    id: 'INTERNATIONAL_EXPRESS',
    label: 'International Express Shipping (DHL / EMS)',
    subtitle: 'Estimated 5–10 business days worldwide',
    feeVnd: 250_000,
  },
];

export function CheckoutPage() {
  const { user, initialized, checkSession } = useAuthStore();
  const [bagItems, setBagItems] = useState<BagItem[]>(() => loadPersistedBag());

  const countryOptions = useMemo(() => {
    const mapped = worldCountries
      .map((c) => ({
        code: c.cca2,
        name: c.name.common,
        callingCode:
          c.idd?.root && c.idd?.suffixes?.length
            ? `${c.idd.root}${c.idd.suffixes.length === 1 ? c.idd.suffixes[0] : ''}`
            : '',
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const vn = mapped.find((c) => c.code === 'VN');
    const rest = mapped.filter((c) => c.code !== 'VN');
    return vn ? [vn, ...rest] : mapped;
  }, []);

  const [countryId, setCountryId] = useState<string>('VN');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<VnLocation | null>(null);
  const [adminLabelOverride, setAdminLabelOverride] = useState('');
  const [provinceId, setProvinceId] = useState<string | null>(null);
  const [districtId, setDistrictId] = useState<string | null>(null);
  const [wardId, setWardId] = useState<string | null>(null);
  const [intlRegion, setIntlRegion] = useState('');

  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('HCM_STANDARD');
  const [lockedShippingFee, setLockedShippingFee] = useState<number>(0);
  const [orderNote, setOrderNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDto | null>(null);
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);

  const isVietnam = countryId === 'VN';
  const activeCountry = countryOptions.find((c) => c.code === countryId);

  useEffect(() => {
    if (!initialized) {
      checkSession();
    }
  }, [initialized, checkSession]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setPhone((prev) => prev || user.phone || '');
      setEmail((prev) => prev || user.email || '');
      setStreetAddress((prev) => prev || user.defaultAddress || '');
    }
  }, [user]);

  useEffect(() => {
    if (confirmedOrder && paymentSectionRef.current) {
      paymentSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [confirmedOrder?.orderCode]);

  const handleCountryChange = (nextCountry: string) => {
    setCountryId(nextCountry);
    setFormError('');
    if (nextCountry === 'VN') {
      setIntlRegion('');
      setShippingMethod('HCM_STANDARD');
    } else {
      setSelectedLocation(null);
      setAdminLabelOverride('');
      setProvinceId(null);
      setDistrictId(null);
      setWardId(null);
      setShippingMethod('INTERNATIONAL_EXPRESS');
    }
  };

  const handleSelectLocation = (loc: VnLocation | null) => {
    setSelectedLocation(loc);
    setAdminLabelOverride(loc ? loc.label : '');
    setProvinceId(loc ? String(loc.pCode) : null);
    setDistrictId(loc && loc.dCode ? String(loc.dCode) : null);
    setWardId(loc ? String(loc.wCode) : null);
    if (formError) setFormError('');
    if (!loc) return;
    if (loc.pCode === 79) {
      setShippingMethod((prev) => (prev === 'HCM_EXPRESS' ? 'HCM_EXPRESS' : 'HCM_STANDARD'));
    } else {
      setShippingMethod('NATIONWIDE_STANDARD');
    }
  };

  const handleSelectStreetSuggestion = (suggestion: LocationSuggestionDto) => {
    if (suggestion.streetLine) {
      setStreetAddress(suggestion.streetLine);
    }
    if (suggestion.adminLabel) {
      setAdminLabelOverride(suggestion.adminLabel);
    }
    setProvinceId(suggestion.provinceId);
    setDistrictId(suggestion.districtId);
    setWardId(suggestion.wardId);

    const pNum = suggestion.provinceId ? Number(suggestion.provinceId) : 0;
    const dNum = suggestion.districtId ? Number(suggestion.districtId) : 0;
    const wNum = suggestion.wardId ? Number(suggestion.wardId) : 0;
    if (suggestion.adminLabel) {
      setSelectedLocation({
        label: suggestion.adminLabel,
        search: suggestion.adminLabel.toLowerCase(),
        pCode: Number.isNaN(pNum) ? 0 : pNum,
        dCode: Number.isNaN(dNum) ? 0 : dNum,
        wCode: Number.isNaN(wNum) ? 0 : wNum,
      });
    }

    if (suggestion.provinceId === '79') {
      setShippingMethod((prev) => (prev === 'HCM_EXPRESS' ? 'HCM_EXPRESS' : 'HCM_STANDARD'));
    } else if (suggestion.provinceId) {
      setShippingMethod('NATIONWIDE_STANDARD');
    }
    if (formError) setFormError('');
  };

  const hasValidRegion = isVietnam
    ? Boolean(adminLabelOverride.trim() || selectedLocation)
    : intlRegion.trim().length > 0;

  const shippingOptions: ShippingOption[] = !hasValidRegion
    ? []
    : !isVietnam
      ? INTERNATIONAL_SHIPPING_OPTIONS
      : provinceId === '79'
        ? HCM_SHIPPING_OPTIONS
        : NATIONWIDE_SHIPPING_OPTIONS;

  const activeShippingOption =
    shippingOptions.find((o) => o.id === shippingMethod) ?? shippingOptions[0] ?? null;

  const activeShippingFee = confirmedOrder
    ? lockedShippingFee
    : activeShippingOption
      ? activeShippingOption.feeVnd
      : 0;

  const itemsSubtotal = confirmedOrder
    ? confirmedOrder.items.reduce((sum, i) => sum + i.unitPriceVnd * i.quantity, 0)
    : calculateBagSubtotal(bagItems);

  const grandTotal = confirmedOrder
    ? confirmedOrder.totalVnd
    : itemsSubtotal + activeShippingFee;

  const totalQuantity = confirmedOrder
    ? confirmedOrder.items.reduce((sum, i) => sum + i.quantity, 0)
    : bagItems.reduce((sum, i) => sum + i.quantity, 0);

  const trimmedEmail = email.trim();
  const isEmailValid = trimmedEmail
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    : Boolean(user);

  const isCheckoutValid =
    bagItems.length > 0 &&
    customerName.trim().length > 0 &&
    phone.trim().length > 0 &&
    streetAddress.trim().length > 0 &&
    hasValidRegion &&
    isEmailValid;

  const isOrderPaid = (confirmedOrder?.paymentStatus || '').toUpperCase() === 'PAID';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCheckoutValid || confirmedOrder) return;
    setFormError('');
    setSubmitting(true);
    try {
      const feeVnd = activeShippingOption ? activeShippingOption.feeVnd : 0;
      const finalRegionLabel = isVietnam
        ? adminLabelOverride.trim() || selectedLocation?.label || ''
        : `${intlRegion.trim()}, ${activeCountry?.name || countryId}`;

      const payload = {
        recipientName: customerName.trim(),
        recipientPhone: phone.trim(),
        recipientEmail: trimmedEmail || undefined,
        shippingAddress: streetAddress.trim(),
        shippingCity: finalRegionLabel,
        countryId,
        provinceCode: isVietnam ? provinceId || undefined : undefined,
        districtCode: isVietnam ? districtId || undefined : undefined,
        wardCode: isVietnam ? wardId || undefined : undefined,
        shippingMethod: activeShippingOption?.id || shippingMethod,
        shippingFeeVnd: feeVnd,
        paymentMethod: 'BANK',
        note: orderNote.trim() || undefined,
        items: bagItems.map((item) => ({
          productSlug: item.productId,
          productName: item.name,
          size: item.size,
          colorName: item.colorName,
          unitPriceVnd: item.priceVnd,
          quantity: item.quantity,
          imageUrl: item.image,
        })),
      };

      const created = user
        ? await userService.placeOrder(payload)
        : await userService.placeGuestOrder(payload);

      setLockedShippingFee(feeVnd);
      setConfirmedOrder(created);
      setBagItems([]);
      savePersistedBag([]);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Không thể tạo thanh toán. Vui lòng kiểm tra lại thông tin.'
        : 'Không thể tạo thanh toán. Vui lòng thử lại.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const displayItems = confirmedOrder
    ? confirmedOrder.items.map((item, idx) => ({
        key: `${item.productSlug || item.productName}-${item.size}-${idx}`,
        name: item.productName,
        variant: [item.colorName, item.size].filter(Boolean).join(' / '),
        quantity: item.quantity,
        lineTotal: item.unitPriceVnd * item.quantity,
        image: item.imageUrl || '',
      }))
    : bagItems.map((item) => ({
        key: item.key,
        name: item.name,
        variant: [item.colorName, item.size].filter(Boolean).join(' / '),
        quantity: item.quantity,
        lineTotal: item.priceVnd * item.quantity,
        image: item.image,
      }));

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111]">
      {/* Top Bar */}
      <header className="border-b border-[#111111] bg-white">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-black uppercase tracking-[-0.04em] text-[#0E0E0E]"
          >
            LAGIISM
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#111111] hover:text-[#9E3E24] transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>QUAY LẠI CỬA HÀNG</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-8 md:py-12">
        {displayItems.length === 0 && !confirmedOrder ? (
          <div className="border border-[#111111] bg-white p-12 text-center space-y-4 max-w-lg mx-auto">
            <ShoppingBag size={28} className="mx-auto text-[#6E6D68]" aria-hidden="true" />
            <h1 className="text-xl font-black uppercase tracking-[-0.02em]">
              GIỎ HÀNG ĐANG TRỐNG
            </h1>
            <p className="text-xs text-[#6E6D68]">
              Vui lòng chọn sản phẩm trước khi tiến hành thanh toán.
            </p>
            <Link
              to="/shop"
              className="inline-block bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors"
            >
              KHÁM PHÁ SẢN PHẨM
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Shipping & Payment Form */}
            <div className="lg:col-span-7 space-y-6">
              <form
                id="checkout-form"
                onSubmit={handleSubmit}
                className="border border-[#111111] bg-white p-6 md:p-8 space-y-6"
              >
                {/* Section 1: Thông tin giao hàng */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#111111] pb-2.5">
                    <h1 className="text-base font-black uppercase tracking-[-0.02em]">
                      Thông tin giao hàng
                    </h1>
                    {confirmedOrder && (
                      <span className="font-mono text-[10px] font-bold uppercase text-[#555555]">
                        #{confirmedOrder.orderCode}
                      </span>
                    )}
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="border border-red-700 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                    >
                      {formError}
                    </div>
                  )}

                  {/* Họ và tên */}
                  <div>
                    <label
                      htmlFor="co-name"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                    >
                      Họ và tên <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      required
                      disabled={Boolean(confirmedOrder)}
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="Nhập họ và tên"
                      className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                    />
                  </div>

                  {/* Số điện thoại & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="co-phone"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                      >
                        Số điện thoại <span className="text-red-700">*</span>
                      </label>
                      <div className="flex items-stretch border border-[#D4D2CA] focus-within:border-[#111111] bg-[#F4F3EF] transition-colors">
                        <span className="inline-flex items-center px-3 border-r border-[#D4D2CA] font-mono text-xs font-bold text-[#333333] bg-[#EAE8E1] shrink-0">
                          {countryId} {activeCountry?.callingCode || ''}
                        </span>
                        <input
                          id="co-phone"
                          type="tel"
                          required
                          disabled={Boolean(confirmedOrder)}
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="Nhập số điện thoại"
                          className="w-full rounded-none shadow-none px-3 py-2.5 font-mono text-sm text-[#111111] placeholder:text-[#6E6D68] bg-transparent focus:outline-none disabled:opacity-70"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="co-email"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                      >
                        Email {!user && <span className="text-red-700">*</span>}
                        {user && (
                          <span className="font-normal text-[#6E6D68]"> (Không bắt buộc)</span>
                        )}
                      </label>
                      <input
                        id="co-email"
                        type="email"
                        required={!user}
                        disabled={Boolean(confirmedOrder)}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="Nhập email"
                        className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 font-mono text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Global Country Selector (Quốc gia / Khu vực — Vietnam pinned first) */}
                  <div>
                    <label
                      htmlFor="co-country"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                    >
                      Quốc gia / Khu vực <span className="text-red-700">*</span>
                    </label>
                    <select
                      id="co-country"
                      disabled={Boolean(confirmedOrder)}
                      value={countryId}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 text-sm font-medium text-[#111111] focus:outline-none disabled:opacity-70 cursor-pointer transition-colors"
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
                      {/* VN Street & Admin Auto-Fill (250ms debounced -> /api/v1/locations/autocomplete) */}
                      <div>
                        <label
                          htmlFor="co-street"
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                        >
                          Địa chỉ, tên đường <span className="text-red-700">*</span>
                        </label>
                        <StreetAddressAutocomplete
                          id="co-street"
                          countryId={countryId}
                          disabled={Boolean(confirmedOrder)}
                          value={streetAddress}
                          placeholder="Nhập số nhà, tên đường (vd: 86 Thống Nhất La Gi)..."
                          onChange={(next) => {
                            setStreetAddress(next);
                            if (formError) setFormError('');
                          }}
                          onSelectSuggestion={handleSelectStreetSuggestion}
                        />
                      </div>

                      {/* VN Province / Ward Selector (auto-populated from street suggestion or manual pick) */}
                      <div className="space-y-2">
                        {adminLabelOverride && (
                          <div className="border border-[#111111] bg-[#EAE8E1]/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[#111111]">
                              <span className="font-mono text-[10px] uppercase text-[#6E6D68] mr-2">
                                KHU VỰC:
                              </span>
                              {adminLabelOverride}
                            </span>
                            {!confirmedOrder && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminLabelOverride('');
                                  setSelectedLocation(null);
                                  setProvinceId(null);
                                  setDistrictId(null);
                                  setWardId(null);
                                }}
                                className="font-mono text-[10px] uppercase underline text-[#6E6D68] hover:text-[#111111] cursor-pointer shrink-0"
                              >
                                ĐỔI
                              </button>
                            )}
                          </div>
                        )}

                        {!adminLabelOverride && (
                          <AddressAutocomplete
                            id="co-region"
                            value={selectedLocation}
                            disabled={Boolean(confirmedOrder)}
                            onSelect={handleSelectLocation}
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* International Fallback */}
                      <div>
                        <label
                          htmlFor="co-street"
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                        >
                          Địa chỉ, tên đường / Street Address <span className="text-red-700">*</span>
                        </label>
                        <input
                          id="co-street"
                          type="text"
                          required
                          disabled={Boolean(confirmedOrder)}
                          value={streetAddress}
                          onChange={(e) => {
                            setStreetAddress(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="Street address, apartment, suite..."
                          className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="co-intl-region"
                          className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                        >
                          Thành phố / Bang / Mã bưu điện <span className="text-red-700">*</span>
                        </label>
                        <input
                          id="co-intl-region"
                          type="text"
                          required
                          disabled={Boolean(confirmedOrder)}
                          value={intlRegion}
                          onChange={(e) => {
                            setIntlRegion(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="City, State/Province, Postal Code"
                          className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Section 2: Phương thức giao hàng */}
                <div className="space-y-2.5 pt-2 border-t border-[#E5E4DF]">
                  <h2 className="text-sm font-black uppercase tracking-[-0.01em] flex items-center gap-2">
                    <Truck size={15} aria-hidden="true" />
                    <span>Phương thức giao hàng</span>
                  </h2>
                  {!hasValidRegion ? (
                    <div className="border border-dashed border-[#B8B6AE] bg-[#F4F3EF] px-4 py-3 text-xs text-[#6E6D68]">
                      Nhập địa chỉ để xem các phương thức giao hàng
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {shippingOptions.map((opt) => {
                        const selected = activeShippingOption?.id === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(confirmedOrder)}
                            onClick={() => setShippingMethod(opt.id)}
                            aria-pressed={selected}
                            className={`w-full text-left rounded-none shadow-none border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default transition-colors ${
                              selected
                                ? 'border-[#111111] bg-[#111111] text-[#F4F3EF]'
                                : 'border-[#D4D2CA] bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1] hover:border-[#111111]'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold">{opt.label}</p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  selected ? 'text-[#F4F3EF]/75' : 'text-[#6E6D68]'
                                }`}
                              >
                                {opt.subtitle}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-xs font-bold shrink-0">
                              {formatVND(opt.feeVnd)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 3: Phương thức thanh toán (Bank Transfer Only) */}
                <div className="space-y-2.5 pt-2 border-t border-[#E5E4DF]">
                  <h2 className="text-sm font-black uppercase tracking-[-0.01em] flex items-center gap-2">
                    <Lock size={14} aria-hidden="true" />
                    <span>Phương thức thanh toán</span>
                  </h2>
                  <div className="border border-[#111111] bg-[#F4F3EF] px-4 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase text-[#111111]">
                        Chuyển khoản ngân hàng (VietQR)
                      </p>
                      <p className="text-[11px] text-[#6E6D68] mt-0.5">
                        Mã QR thanh toán sẽ hiển thị ngay bên dưới sau khi tạo đơn hàng.
                      </p>
                    </div>
                    <span className="border border-[#111111] bg-[#111111] text-white px-2 py-0.5 font-mono text-[9px] font-bold uppercase shrink-0">
                      BANK TRANSFER
                    </span>
                  </div>
                </div>

                {/* Section 4: Ghi chú đơn hàng */}
                <div className="space-y-2 pt-2 border-t border-[#E5E4DF]">
                  <label
                    htmlFor="co-note"
                    className="block text-sm font-black uppercase tracking-[-0.01em]"
                  >
                    Ghi chú đơn hàng
                  </label>
                  <textarea
                    id="co-note"
                    rows={3}
                    disabled={Boolean(confirmedOrder)}
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Ghi chú thêm về giao hàng (không bắt buộc)"
                    className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                  />
                </div>
              </form>

              {/* Inline QR Payment Panel directly below Shipping Information */}
              {confirmedOrder && (
                <div
                  ref={paymentSectionRef}
                  className="border-2 border-[#111111] bg-white p-6 md:p-8 space-y-4"
                >
                  <div
                    className={`border p-4 space-y-2 ${
                      isOrderPaid
                        ? 'border-emerald-700 bg-emerald-50/70'
                        : 'border-[#111111] bg-[#F4F3EF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                          isOrderPaid ? 'text-emerald-800' : 'text-[#9E3E24]'
                        }`}
                      >
                        {isOrderPaid && <CheckCircle2 size={14} aria-hidden="true" />}
                        {isOrderPaid ? 'PAYMENT CONFIRMED' : 'AWAITING PAYMENT'}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#555555]">
                        BANK TRANSFER
                      </span>
                    </div>

                    <h3 className="font-mono-tabular text-base font-black text-[#111111]">
                      {isOrderPaid
                        ? `ĐƠN HÀNG #${confirmedOrder.orderCode} ĐÃ THANH TOÁN`
                        : `THANH TOÁN CHO ĐƠN HÀNG #${confirmedOrder.orderCode}`}
                    </h3>

                    <p className="text-xs leading-relaxed text-[#333333]">
                      {isOrderPaid
                        ? 'Thanh toán thành công! Đơn hàng đã được xác nhận và email xác nhận đã được gửi tới hộp thư của bạn.'
                        : 'Quét mã QR bên dưới bằng ứng dụng ngân hàng để thanh toán cho đơn hàng này. Trạng thái sẽ tự động cập nhật ngay khi chuyển khoản hoàn tất.'}
                    </p>
                  </div>

                  <PaymentQrCard
                    order={confirmedOrder}
                    mode="customer"
                    onOrderUpdated={setConfirmedOrder}
                  />

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    {confirmedOrder.publicAccessToken && (
                      <Link
                        to={`/order/${confirmedOrder.orderCode}?token=${confirmedOrder.publicAccessToken}`}
                        className="flex-1 text-center border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white py-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors"
                      >
                        XEM CHI TIẾT ĐƠN HÀNG →
                      </Link>
                    )}
                    <Link
                      to="/shop"
                      className="flex-1 text-center bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] py-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors"
                    >
                      TIẾP TỤC MUA SẮM
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Sticky Cart, Order Summary & Payment CTA */}
            <aside className="lg:col-span-5 lg:sticky lg:top-8 border border-[#111111] bg-white p-6 md:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-[#111111] pb-3">
                <h2 className="text-base font-black uppercase tracking-[-0.02em]">
                  Giỏ hàng ({totalQuantity})
                </h2>
                {!confirmedOrder && (
                  <Link
                    to="/shop"
                    className="font-mono text-[10px] uppercase underline text-[#555555] hover:text-[#111111]"
                  >
                    THÊM SẢN PHẨM
                  </Link>
                )}
              </div>

              {/* Cart Items List */}
              <ul className="divide-y divide-[#EAEAE8] max-h-[380px] overflow-y-auto pr-1">
                {displayItems.map((item) => (
                  <li key={item.key} className="py-3.5 flex items-center gap-3.5">
                    <div className="relative w-16 h-20 bg-[#EAE8E1] border border-[#D4D2CA] shrink-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-mono text-[9px] text-[#6E6D68]">
                          LAGIISM
                        </div>
                      )}
                      <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 bg-[#111111] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                        {item.quantity}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      {item.variant && (
                        <p className="font-mono text-[10px] uppercase text-[#6E6D68]">
                          {item.variant}
                        </p>
                      )}
                      <p className="text-xs font-bold uppercase text-[#111111] leading-snug mt-0.5 line-clamp-2">
                        {item.name}
                      </p>
                    </div>

                    <span className="font-mono-tabular text-xs font-bold text-[#111111] shrink-0">
                      {formatVND(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Tóm tắt đơn hàng */}
              <div className="border-t border-[#111111] pt-4 space-y-2.5">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                  Tóm tắt đơn hàng
                </h3>

                <div className="flex items-center justify-between text-xs text-[#333333]">
                  <span>Tổng tiền hàng</span>
                  <span className="font-mono-tabular font-semibold text-[#111111]">
                    {formatVND(itemsSubtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-[#333333]">
                  <span>Phí vận chuyển</span>
                  <span className="font-mono-tabular text-xs font-semibold text-[#111111]">
                    {hasValidRegion || confirmedOrder ? formatVND(activeShippingFee) : '—'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between border-t border-[#E5E4DF] pt-3 mt-2">
                  <span className="text-sm font-black uppercase text-[#111111]">
                    Tổng thanh toán
                  </span>
                  <span className="font-mono-tabular text-xl font-black text-[#111111]">
                    {formatVND(grandTotal)}
                  </span>
                </div>
              </div>

              {/* Payment CTA Button on the Right, directly under Order Summary */}
              {!confirmedOrder && (
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || !isCheckoutValid}
                  className="w-full rounded-none shadow-none bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] py-4 text-xs font-mono font-bold uppercase tracking-[0.1em] hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#0E0E0E] disabled:hover:border-[#111111] cursor-pointer transition-colors"
                >
                  {submitting
                    ? 'ĐANG TẠO MÃ QR THANH TOÁN...'
                    : `TẠO THANH TOÁN — ${formatVND(grandTotal)}`}
                </button>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
