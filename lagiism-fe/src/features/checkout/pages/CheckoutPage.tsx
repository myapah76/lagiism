import axios from 'axios';
import { ArrowLeft, CheckCircle2, Clock, Lock, Minus, Plus, ShoppingBag, Tag, Trash2, Truck } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import worldCountries from 'world-countries';
import { PaymentQrCard } from '../../payment/components/PaymentQrCard';
import { catalogService } from '../../../services/catalog.service';
import { cmsService } from '../../../services/cms.service';
import { userService } from '../../../services/user.service';
import { voucherService } from '../../../services/voucher.service';
import { useAuthStore } from '../../../stores/auth.store';
import {
  OrderDto,
  ProductCardResponse,
  VoucherCheckResponse,
  VoucherDto,
} from '../../../types/api';
import { BagItem } from '../../../types/store';
import { loadPersistedBag, savePersistedBag, syncBagWithCatalog } from '../../../utils/bagStorage';
import { computeDeliveryEstimate } from '../../../utils/deliveryEstimate';
import { isCheckoutEnabled, resolveInstagramDmUrl } from '../../../utils/instagramOrder';
import { calculateBagSubtotal, formatVND } from '../../../utils/storeLogic';
import { AddressAutocomplete, VnLocation } from '../components/AddressAutocomplete';

type ShippingMethodId = 'NATIONWIDE_STANDARD' | 'INTERNATIONAL_EXPRESS';

interface ShippingOption {
  id: ShippingMethodId;
  label: string;
  subtitle: string;
  feeVnd: number;
}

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
  const [provinceId, setProvinceId] = useState<string | null>(null);
  const [districtId, setDistrictId] = useState<string | null>(null);
  const [wardId, setWardId] = useState<string | null>(null);
  const [intlRegion, setIntlRegion] = useState('');

  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('NATIONWIDE_STANDARD');
  const [freeShippingEnabled, setFreeShippingEnabled] = useState<boolean>(false);
  const [lockedShippingFee, setLockedShippingFee] = useState<number>(0);
  const [orderNote, setOrderNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDto | null>(null);
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [publicProducts, setPublicProducts] = useState<ProductCardResponse[]>([]);
  const [publicVouchers, setPublicVouchers] = useState<VoucherDto[]>([]);
  const [voucherInput, setVoucherInput] = useState('');
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherCheckResponse | null>(null);
  const [voucherMessage, setVoucherMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);

  const isVietnam = countryId === 'VN';
  const activeCountry = countryOptions.find((c) => c.code === countryId);
  const checkoutEnabled = isCheckoutEnabled(siteSettings);
  const instagramDmUrl = resolveInstagramDmUrl(siteSettings);

  useEffect(() => {
    if (!initialized) {
      checkSession();
    }
  }, [initialized, checkSession]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      cmsService.getPublicHomepage(),
      voucherService.listPublicVouchers(),
      catalogService.listPublicProducts(),
    ]).then(([hpRes, vRes, pRes]) => {
      if (!active) return;
      if (hpRes.status === 'fulfilled' && hpRes.value?.settings) {
        setSiteSettings(hpRes.value.settings);
        setFreeShippingEnabled(hpRes.value.settings.free_shipping_enabled === 'true');
      }
      if (vRes.status === 'fulfilled') setPublicVouchers(vRes.value);
      if (pRes.status === 'fulfilled') {
        setPublicProducts(pRes.value);
        setBagItems((prev) => {
          const synced = syncBagWithCatalog(prev, pRes.value);
          if (synced !== prev) {
            savePersistedBag(synced);
          }
          return synced;
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      const isAdminOrStaff =
        user.role === 'ADMIN' ||
        user.role === 'STAFF' ||
        (user.roles || []).some((r) => r === 'ADMIN' || r === 'STAFF');
      const isAdminEmail = (user.email || '').trim().toLowerCase() === 'admin@lagiism.com';
      if (!isAdminOrStaff) {
        setCustomerName((prev) => prev || user.fullName || '');
        setPhone((prev) => prev || user.phone || '');
        setStreetAddress((prev) => prev || user.defaultAddress || '');
      }
      if (!isAdminOrStaff && !isAdminEmail) {
        setEmail((prev) => prev || user.email || '');
      }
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
      setShippingMethod('NATIONWIDE_STANDARD');
    } else {
      setSelectedLocation(null);
      setProvinceId(null);
      setDistrictId(null);
      setWardId(null);
      setShippingMethod('INTERNATIONAL_EXPRESS');
    }
  };

  const handleSelectLocation = (loc: VnLocation | null) => {
    setSelectedLocation(loc);
    setProvinceId(loc ? String(loc.pCode) : null);
    setDistrictId(loc && loc.dCode ? String(loc.dCode) : null);
    setWardId(loc ? String(loc.wCode) : null);
    if (formError) setFormError('');
    if (!loc) return;
    setShippingMethod('NATIONWIDE_STANDARD');
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const productBySlug = useMemo(() => {
    const map = new Map<string, ProductCardResponse>();
    for (const p of publicProducts) {
      map.set(p.slug.trim().toLowerCase(), p);
    }
    return map;
  }, [publicProducts]);

  const enrichedBagItems = useMemo(
    () =>
      bagItems.map((item) => {
        const live = productBySlug.get(item.productId.trim().toLowerCase());
        return {
          ...item,
          categoryCode: (live?.categoryCode || item.categoryCode || '').trim().toUpperCase(),
          setSlot: (live?.setSlot || '').trim().toUpperCase(),
          preOrder: live ? Boolean(live.preOrder) : Boolean(item.preOrder),
          preOrderDays: live ? (live.preOrderDays ?? null) : (item.preOrderDays ?? null),
        };
      }),
    [bagItems, productBySlug]
  );

  const presentCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of enrichedBagItems) {
      if (item.categoryCode) set.add(item.categoryCode);
      if (item.setSlot && item.setSlot !== 'NONE') set.add(item.setSlot);
    }
    return set;
  }, [enrichedBagItems]);

  const deliveryEstimate = useMemo(
    () => computeDeliveryEstimate(enrichedBagItems, siteSettings),
    [enrichedBagItems, siteSettings]
  );

  const hasValidRegion = isVietnam
    ? Boolean(selectedLocation)
    : intlRegion.trim().length > 0;

  const baseShippingOptions: ShippingOption[] = !hasValidRegion
    ? []
    : !isVietnam
      ? INTERNATIONAL_SHIPPING_OPTIONS
      : NATIONWIDE_SHIPPING_OPTIONS;

  const shippingOptions: ShippingOption[] = baseShippingOptions.map((opt) => {
    let subtitle = opt.subtitle;
    if (opt.id === 'NATIONWIDE_STANDARD') {
      subtitle = `Dự kiến ${deliveryEstimate.labelVi}`;
    } else if (opt.id === 'INTERNATIONAL_EXPRESS' && deliveryEstimate.hasPreOrder) {
      subtitle = `Estimated ${deliveryEstimate.labelEn}`;
    }
    return {
      ...opt,
      subtitle,
      feeVnd: freeShippingEnabled ? 0 : opt.feeVnd,
    };
  });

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

  const discountVnd = confirmedOrder
    ? confirmedOrder.discountVnd || 0
    : appliedVoucher?.valid
      ? appliedVoucher.discountVnd
      : 0;

  const grandTotal = confirmedOrder
    ? confirmedOrder.totalVnd
    : Math.max(0, itemsSubtotal - discountVnd) + activeShippingFee;

  const totalQuantity = confirmedOrder
    ? confirmedOrder.items.reduce((sum, i) => sum + i.quantity, 0)
    : bagItems.reduce((sum, i) => sum + i.quantity, 0);

  const handleApplyVoucherCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setVoucherMessage({ type: 'err', text: 'Vui lòng nhập mã voucher.' });
      return;
    }
    setCheckingVoucher(true);
    setVoucherMessage(null);
    try {
      const res = await voucherService.checkVoucher({
        code,
        items: enrichedBagItems.map((i) => ({
          productSlug: i.productId,
          categoryCode: i.categoryCode || undefined,
          unitPriceVnd: i.priceVnd,
          quantity: i.quantity,
        })),
      });
      if (res.valid) {
        setAppliedVoucher(res);
        setVoucherInput(res.code);
        setVoucherMessage({
          type: 'ok',
          text: `${res.message} (-${formatVND(res.discountVnd)})`,
        });
      } else {
        setAppliedVoucher(null);
        setVoucherMessage({ type: 'err', text: res.message });
      }
    } catch (err) {
      setAppliedVoucher(null);
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.message || 'Không thể kiểm tra mã voucher.'
        : 'Không thể kiểm tra mã voucher.';
      setVoucherMessage({ type: 'err', text: msg });
    } finally {
      setCheckingVoucher(false);
    }
  };

  const trimmedEmail = email.trim();
  const isOrderPaid = (confirmedOrder?.paymentStatus || '').toUpperCase() === 'PAID';

  const validateCheckoutFields = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!customerName.trim()) {
      errs.recipientName = 'Vui lòng nhập họ và tên người nhận.';
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      errs.recipientPhone = 'Vui lòng nhập số điện thoại.';
    } else if (!/^[0-9+\-\s().]{8,20}$/.test(cleanPhone)) {
      errs.recipientPhone = 'Số điện thoại không hợp lệ (cần 8–20 chữ số).';
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.recipientEmail = 'Địa chỉ email không đúng định dạng (vd: ten@domain.com).';
    }
    if (!streetAddress.trim()) {
      errs.shippingAddress = 'Vui lòng nhập số nhà, tên đường giao hàng.';
    }
    if (!hasValidRegion) {
      errs.shippingCity = isVietnam
        ? 'Vui lòng chọn Tỉnh/Thành phố & Phường/Xã.'
        : 'Vui lòng nhập Thành phố / Bang / Mã bưu điện.';
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmedOrder || bagItems.length === 0) return;

    const clientErrors = validateCheckoutFields();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Vui lòng kiểm tra lại các thông tin bị lỗi bên dưới.');
      return;
    }

    setFieldErrors({});
    setFormError('');
    setSubmitting(true);
    try {
      const feeVnd = activeShippingOption ? activeShippingOption.feeVnd : 0;
      const finalRegionLabel = isVietnam
        ? selectedLocation?.label || ''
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
        voucherCode: appliedVoucher?.valid ? appliedVoucher.code : undefined,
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
      if (axios.isAxiosError(err)) {
        const respData = err.response?.data;
        if (respData?.data && typeof respData.data === 'object' && !Array.isArray(respData.data)) {
          setFieldErrors(respData.data as Record<string, string>);
        }
        setFormError(
          respData?.message || 'Không thể tạo thanh toán. Vui lòng kiểm tra lại thông tin.'
        );
      } else {
        setFormError('Không thể tạo thanh toán. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateBagQuantity = (itemKey: string, delta: number) => {
    if (confirmedOrder) return;
    setBagItems((prev) => {
      const next = prev
        .map((item) =>
          item.key === itemKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0);
      savePersistedBag(next);
      return next;
    });
    if (appliedVoucher) {
      setAppliedVoucher(null);
      setVoucherMessage(null);
    }
  };

  const handleRemoveBagItem = (itemKey: string) => {
    if (confirmedOrder) return;
    setBagItems((prev) => {
      const next = prev.filter((item) => item.key !== itemKey);
      savePersistedBag(next);
      return next;
    });
    if (appliedVoucher) {
      setAppliedVoucher(null);
      setVoucherMessage(null);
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
        preOrder: false,
      }))
    : enrichedBagItems.map((item) => ({
        key: item.key,
        name: item.name,
        variant: [item.colorName, item.size].filter(Boolean).join(' / '),
        quantity: item.quantity,
        lineTotal: item.priceVnd * item.quantity,
        image: item.image,
        preOrder: Boolean(item.preOrder),
      }));

  return (
    <div className="min-h-screen bg-white text-[#111111] border-0 rounded-none">
      {/* Top Bar */}
      <header className="bg-[#F8F8F8] border-0 rounded-none">
        <div className="w-full px-4 md:px-8 h-16 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-bold uppercase tracking-[-0.04em] text-[#0E0E0E]"
          >
            LAGIISM
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#111111] hover:text-[#9E3E24] transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>QUAY LẠI CỬA HÀNG</span>
          </Link>
        </div>
      </header>

      <main className="w-full px-4 md:px-8 py-8 md:py-12">
        {!checkoutEnabled && !confirmedOrder ? (
          <div className="border-0 rounded-none bg-[#F8F8F8] p-10 md:p-12 text-center space-y-4 max-w-lg mx-auto">
            <ShoppingBag size={28} className="mx-auto text-[#6E6D68]" aria-hidden="true" />
            <h1 className="text-xl font-normal uppercase tracking-[0.04em]">
              ĐẶT HÀNG QUA INSTAGRAM
            </h1>
            <p className="text-xs font-normal text-[#555555] leading-relaxed">
              Thanh toán trực tuyến trên website hiện đang tạm đóng. Vui lòng nhắn tin trực tiếp qua
              Instagram LAGIISM để được hỗ trợ đặt hàng nhanh nhất.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={instagramDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-block bg-[#111111] text-white rounded-none px-6 py-3 text-xs font-normal uppercase tracking-[0.08em] hover:bg-[#2A2A2A] transition-colors"
              >
                NHẮN INSTAGRAM ĐẶT HÀNG
              </a>
              <Link
                to="/shop"
                className="w-full sm:w-auto inline-block bg-white text-[#111111] rounded-none px-6 py-3 text-xs font-normal uppercase tracking-[0.08em] hover:bg-[#EAE8E1] transition-colors"
              >
                QUAY LẠI CỬA HÀNG
              </Link>
            </div>
          </div>
        ) : displayItems.length === 0 && !confirmedOrder ? (
          <div className="border-0 rounded-none bg-[#F8F8F8] p-12 text-center space-y-4 max-w-lg mx-auto">
            <ShoppingBag size={28} className="mx-auto text-[#6E6D68]" aria-hidden="true" />
            <h1 className="text-xl font-bold uppercase tracking-[-0.02em]">
              GIỎ HÀNG ĐANG TRỐNG
            </h1>
            <p className="text-xs text-[#6E6D68]">
              Vui lòng chọn sản phẩm trước khi tiến hành thanh toán.
            </p>
            <Link
              to="/shop"
              className="inline-block bg-black text-white border border-black rounded-none px-6 py-3 text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] transition-colors"
            >
              KHÁM PHÁ SẢN PHẨM
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Shipping & Payment Form */}
            <div className="lg:col-span-7 space-y-8">
              <form
                id="checkout-form"
                noValidate
                onSubmit={handleSubmit}
                className="border-0 rounded-none bg-white space-y-8"
              >
                {/* Section 1: Thông tin giao hàng */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-1">
                    <h1 className="text-base font-bold uppercase tracking-[0.02em]">
                      Thông tin giao hàng
                    </h1>
                    {confirmedOrder && (
                      <span className="text-[11px] font-bold uppercase text-[#555555]">
                        #{confirmedOrder.orderCode}
                      </span>
                    )}
                  </div>

                  {formError && (
                    <div
                      role="alert"
                      className="border-0 rounded-none bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                    >
                      {formError}
                    </div>
                  )}

                  {/* Họ và tên */}
                  <div>
                    <label
                      htmlFor="co-name"
                      className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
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
                        clearFieldError('recipientName');
                        if (formError) setFormError('');
                      }}
                      placeholder="Nhập họ và tên"
                      className={`w-full rounded-none shadow-none px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors ${
                        fieldErrors.recipientName
                          ? 'border border-red-700 bg-red-50/50'
                          : 'border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF]'
                      }`}
                    />
                    {fieldErrors.recipientName && (
                      <p className="mt-1 text-[11px] font-medium text-red-700">
                        {fieldErrors.recipientName}
                      </p>
                    )}
                  </div>

                  {/* Số điện thoại & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="co-phone"
                        className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                      >
                        Số điện thoại <span className="text-red-700">*</span>
                      </label>
                      <div
                        className={`flex items-stretch rounded-none transition-colors ${
                          fieldErrors.recipientPhone
                            ? 'border border-red-700 bg-red-50/50'
                            : 'border-0 bg-[#F5F5F5] focus-within:bg-[#EFEFEF]'
                        }`}
                      >
                        <span className="inline-flex items-center px-3 text-xs font-bold text-[#333333] bg-[#EAEAEA] shrink-0">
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
                            clearFieldError('recipientPhone');
                            if (formError) setFormError('');
                          }}
                          placeholder="Nhập số điện thoại"
                          className="w-full rounded-none shadow-none border-0 px-3 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] bg-transparent focus:outline-none disabled:opacity-70"
                        />
                      </div>
                      {fieldErrors.recipientPhone && (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.recipientPhone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="co-email"
                        className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                      >
                        Email <span className="font-normal text-[#6E6D68]">(Không bắt buộc)</span>
                      </label>
                      <input
                        id="co-email"
                        name="checkout_customer_email"
                        type="email"
                        autoComplete="off"
                        disabled={Boolean(confirmedOrder)}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError('recipientEmail');
                          if (formError) setFormError('');
                        }}
                        placeholder="Nhập email để theo dõi đơn hàng (không bắt buộc)"
                        className={`w-full rounded-none shadow-none px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors ${
                          fieldErrors.recipientEmail
                            ? 'border border-red-700 bg-red-50/50'
                            : 'border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF]'
                        }`}
                      />
                      {fieldErrors.recipientEmail ? (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.recipientEmail}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[11px] leading-snug text-[#6E6D68]">
                          Nhập email để nhận xác nhận và dễ dàng theo dõi tình trạng đơn hàng của bạn.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Global Country Selector (Quốc gia / Khu vực — Vietnam pinned first) */}
                  <div>
                    <label
                      htmlFor="co-country"
                      className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                    >
                      Quốc gia / Khu vực <span className="text-red-700">*</span>
                    </label>
                    <select
                      id="co-country"
                      disabled={Boolean(confirmedOrder)}
                      value={countryId}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm font-medium text-[#111111] focus:outline-none disabled:opacity-70 cursor-pointer transition-colors"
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
                      {/* VN Province / Ward Selector (first) */}
                      <div className="space-y-2">
                        <AddressAutocomplete
                          id="co-region"
                          value={selectedLocation}
                          disabled={Boolean(confirmedOrder)}
                          onSelect={(loc) => {
                            clearFieldError('shippingCity');
                            handleSelectLocation(loc);
                          }}
                        />
                        {fieldErrors.shippingCity && (
                          <p className="text-[11px] font-medium text-red-700">
                            {fieldErrors.shippingCity}
                          </p>
                        )}
                      </div>

                      {/* VN Street Address Input (after Province / Ward) */}
                      <div>
                        <label
                          htmlFor="co-street"
                          className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
                        >
                          Địa chỉ, tên đường <span className="text-red-700">*</span>
                        </label>
                        <input
                          id="co-street"
                          type="text"
                          required
                          disabled={Boolean(confirmedOrder)}
                          value={streetAddress}
                          onChange={(e) => {
                            setStreetAddress(e.target.value);
                            clearFieldError('shippingAddress');
                            if (formError) setFormError('');
                          }}
                          placeholder="Nhập số nhà, tên đường (vd: 86 Thống Nhất)..."
                          className={`w-full rounded-none shadow-none px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors ${
                            fieldErrors.shippingAddress
                              ? 'border border-red-700 bg-red-50/50'
                              : 'border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF]'
                          }`}
                        />
                        {fieldErrors.shippingAddress && (
                          <p className="mt-1 text-[11px] font-medium text-red-700">
                            {fieldErrors.shippingAddress}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* International Fallback */}
                      <div>
                        <label
                          htmlFor="co-street"
                          className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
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
                          className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="co-intl-region"
                          className="block text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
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
                          className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Section 2: Phương thức giao hàng */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-sm font-bold uppercase tracking-[0.02em] flex items-center gap-2">
                    <Truck size={15} aria-hidden="true" />
                    <span>Phương thức giao hàng</span>
                  </h2>
                  {!hasValidRegion ? (
                    <div className="border-0 rounded-none bg-[#F5F5F5] px-4 py-3 text-xs text-[#6E6D68]">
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
                            className={`w-full text-left rounded-none shadow-none border-0 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default transition-colors ${
                              selected
                                ? 'bg-[#111111] text-white'
                                : 'bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA]'
                            }`}
                          >
                            <div>
                              <p className="text-xs font-bold">{opt.label}</p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  selected ? 'text-white/75' : 'text-[#6E6D68]'
                                }`}
                              >
                                {opt.subtitle}
                              </p>
                            </div>
                            <span className="text-xs font-bold shrink-0">
                              {opt.feeVnd === 0 ? 'MIỄN PHÍ' : formatVND(opt.feeVnd)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 3: Phương thức thanh toán (Bank Transfer Only) */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-sm font-bold uppercase tracking-[0.02em] flex items-center gap-2">
                    <Lock size={14} aria-hidden="true" />
                    <span>Phương thức thanh toán</span>
                  </h2>
                  <div className="border-0 rounded-none bg-[#F5F5F5] px-4 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase text-[#111111]">
                        Chuyển khoản ngân hàng (VietQR)
                      </p>
                      <p className="text-[11px] text-[#6E6D68] mt-0.5">
                        Mã QR thanh toán sẽ hiển thị ngay bên dưới sau khi tạo đơn hàng.
                      </p>
                    </div>
                    <span className="border-0 rounded-none bg-[#111111] text-white px-2.5 py-1 text-[9px] font-bold uppercase shrink-0">
                      BANK TRANSFER
                    </span>
                  </div>
                </div>

                {/* Section 4: Ghi chú đơn hàng */}
                <div className="space-y-2 pt-2">
                  <label
                    htmlFor="co-note"
                    className="block text-sm font-bold uppercase tracking-[0.02em]"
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
                    className="w-full rounded-none shadow-none border-0 bg-[#F5F5F5] focus:bg-[#EFEFEF] px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
                  />
                </div>
              </form>
            </div>

            {/* RIGHT COLUMN: Sticky Cart, Order Summary & Payment CTA */}
            <aside className="lg:col-span-5 lg:sticky lg:top-8 border-0 rounded-none bg-[#F8F8F8] p-6 md:p-7 space-y-5">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-base font-bold uppercase tracking-[0.02em]">
                  Giỏ hàng ({totalQuantity})
                </h2>
                {!confirmedOrder && (
                  <Link
                    to="/shop"
                    className="text-[10px] uppercase underline text-[#555555] hover:text-[#111111]"
                  >
                    THÊM SẢN PHẨM
                  </Link>
                )}
              </div>

              {/* Cart Items List */}
              <ul className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {displayItems.map((item) => (
                  <li key={item.key} className="bg-white p-3 flex items-center gap-3.5 border-0 rounded-none">
                    <div className="relative w-16 h-20 bg-[#F5F5F5] border-0 rounded-none shrink-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover border-0 rounded-none"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[9px] text-[#6E6D68]">
                          LAGIISM
                        </div>
                      )}
                      <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 bg-[#111111] text-white text-[10px] font-bold flex items-center justify-center border-0 rounded-none">
                        {item.quantity}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.variant && (
                          <p className="text-[10px] uppercase text-[#6E6D68]">
                            {item.variant}
                          </p>
                        )}
                        {item.preOrder && (
                          <span className="bg-black text-white px-1.5 py-0.5 font-mono text-[9px] uppercase">
                            PRE-ORDER
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold uppercase text-[#111111] leading-snug mt-0.5 line-clamp-2">
                        {item.name}
                      </p>
                      {!confirmedOrder && (
                        <div className="mt-2 flex items-center gap-3">
                          <div className="inline-flex items-center bg-[#F5F5F5]">
                            <button
                              type="button"
                              aria-label={`Giảm số lượng ${item.name}`}
                              onClick={() => handleUpdateBagQuantity(item.key, -1)}
                              className="w-6 h-6 flex items-center justify-center text-[#111111] hover:bg-[#EAEAEA] cursor-pointer transition-colors"
                            >
                              <Minus size={11} aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center font-mono text-[11px] text-[#111111]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tăng số lượng ${item.name}`}
                              onClick={() => handleUpdateBagQuantity(item.key, 1)}
                              className="w-6 h-6 flex items-center justify-center text-[#111111] hover:bg-[#EAEAEA] cursor-pointer transition-colors"
                            >
                              <Plus size={11} aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            aria-label={`Xóa ${item.name}`}
                            onClick={() => handleRemoveBagItem(item.key)}
                            className="inline-flex items-center gap-1 text-[10px] uppercase text-[#6E6D68] hover:text-red-700 cursor-pointer transition-colors"
                          >
                            <Trash2 size={11} aria-hidden="true" />
                            <span>Xóa</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <span className="text-xs font-bold text-[#111111] shrink-0">
                      {formatVND(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Voucher Input & Public Voucher Suggestions */}
              {!confirmedOrder && (
                <div className="bg-white p-4 space-y-3 border-0 rounded-none">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                      <Tag size={12} aria-hidden="true" />
                      <span>Mã giảm giá / Voucher</span>
                    </h3>
                    {appliedVoucher?.valid && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedVoucher(null);
                          setVoucherInput('');
                          setVoucherMessage(null);
                        }}
                        className="text-[10px] uppercase underline text-[#9E3E24] cursor-pointer"
                      >
                        Bỏ áp dụng
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã voucher..."
                      className="flex-1 bg-[#F5F5F5] px-3 py-2 text-xs font-mono uppercase text-[#111111] placeholder:text-[#6E6D68] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={checkingVoucher}
                      onClick={() => handleApplyVoucherCode(voucherInput)}
                      className="bg-black text-white px-4 py-2 font-mono text-[11px] font-bold uppercase cursor-pointer disabled:opacity-50"
                    >
                      {checkingVoucher ? '...' : 'ÁP DỤNG'}
                    </button>
                  </div>

                  {voucherMessage && (
                    <p
                      className={`text-[11px] ${
                        voucherMessage.type === 'ok' ? 'text-emerald-800' : 'text-red-700'
                      }`}
                    >
                      {voucherMessage.text}
                    </p>
                  )}

                  {publicVouchers.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] uppercase tracking-[0.06em] text-[#6E6D68]">
                          Ưu đãi dành cho bạn
                        </p>
                        <Link
                          to="/vouchers?from=checkout"
                          className="text-[10px] uppercase tracking-[0.06em] text-[#111111] underline underline-offset-4 hover:text-[#9E3E24] transition-colors"
                        >
                          Xem chi tiết ưu đãi
                        </Link>
                      </div>
                      {publicVouchers.map((v) => {
                        const missingCats = (v.requiredCategories || []).filter(
                          (cat) => !presentCategories.has(cat.toUpperCase())
                        );
                        const meetsMinOrder = !v.minOrderVnd || itemsSubtotal >= v.minOrderVnd;
                        const isEligible = missingCats.length === 0 && meetsMinOrder;
                        const isApplied =
                          appliedVoucher?.valid &&
                          appliedVoucher.code.toUpperCase() === v.code.toUpperCase();

                        return (
                          <div
                            key={v.id}
                            className={`p-3 border flex items-center justify-between gap-3 ${
                              isApplied
                                ? 'border-emerald-700 bg-emerald-50/60'
                                : isEligible
                                  ? 'border-black/20 bg-[#FAF9F6]'
                                  : 'border-black/10 bg-[#F5F5F5]/70'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[11px] font-bold uppercase text-[#111111]">
                                  {v.code}
                                </span>
                                <span className="font-mono text-[10px] text-[#9E3E24]">
                                  {v.discountType === 'PERCENT'
                                    ? `-${v.discountValue}%`
                                    : `-${formatVND(v.discountValue)}`}
                                </span>
                              </div>
                              <p className="text-xs text-[#111111] truncate">{v.title}</p>
                            </div>

                            <button
                              type="button"
                              disabled={!isEligible || checkingVoucher}
                              onClick={() => handleApplyVoucherCode(v.code)}
                              className={`shrink-0 px-3 py-1.5 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                isApplied
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-black text-white hover:bg-[#222222]'
                              }`}
                            >
                              {isApplied ? 'ĐÃ ÁP DỤNG' : 'ÁP DỤNG'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tóm tắt đơn hàng */}
              <div className="bg-white p-4 space-y-2.5 border-0 rounded-none">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                  Tóm tắt đơn hàng
                </h3>

                <div className="flex items-center justify-between text-xs text-[#333333]">
                  <span>Tổng tiền hàng</span>
                  <span className="font-semibold text-[#111111]">
                    {formatVND(itemsSubtotal)}
                  </span>
                </div>

                {discountVnd > 0 && (
                  <div className="flex items-center justify-between text-xs text-emerald-800">
                    <span>
                      Giảm giá
                      {(confirmedOrder?.voucherCode || appliedVoucher?.code) &&
                        ` (${confirmedOrder?.voucherCode || appliedVoucher?.code})`}
                    </span>
                    <span className="font-semibold">-{formatVND(discountVnd)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-[#333333]">
                  <span>Phí vận chuyển</span>
                  <span className="text-xs font-semibold text-[#111111]">
                    {hasValidRegion || confirmedOrder
                      ? activeShippingFee === 0
                        ? 'MIỄN PHÍ'
                        : formatVND(activeShippingFee)
                      : '—'}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 pt-1 text-xs text-[#333333]">
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Clock size={12} aria-hidden="true" />
                    <span>Giao hàng dự kiến</span>
                  </span>
                  <span
                    className={`text-right text-[11px] font-medium ${
                      confirmedOrder?.hasPreOrder || deliveryEstimate.hasPreOrder
                        ? 'text-[#9E3E24]'
                        : 'text-[#111111]'
                    }`}
                  >
                    {confirmedOrder?.estimatedDeliveryText || deliveryEstimate.labelVi}
                  </span>
                </div>

                <div className="flex items-baseline justify-between pt-3 mt-1">
                  <span className="text-sm font-bold uppercase text-[#111111]">
                    Tổng thanh toán
                  </span>
                  <span className="text-xl font-bold text-[#111111]">
                    {formatVND(grandTotal)}
                  </span>
                </div>
              </div>

              {/* Primary Payment CTA Button OR Inline QR directly under Tóm tắt đơn hàng */}
              {!confirmedOrder ? (
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || bagItems.length === 0}
                  className="w-full rounded-none shadow-none bg-black text-white border border-black py-4 text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#222222] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  {submitting
                    ? 'ĐANG TẠO MÃ QR THANH TOÁN...'
                    : `HOÀN TẤT ĐƠN HÀNG — ${formatVND(grandTotal)}`}
                </button>
              ) : (
                <div ref={paymentSectionRef} className="space-y-4">
                  {(confirmedOrder.status || '').toUpperCase() === 'CANCELLED' ? (
                    <div className="bg-white p-4 space-y-3 border-0 rounded-none">
                      <p className="text-xs font-bold uppercase text-[#9E3E24]">
                        ĐƠN HÀNG #{confirmedOrder.orderCode} ĐÃ ĐƯỢC HỦY
                      </p>
                      <p className="text-xs text-[#555555]">
                        Đơn hàng chưa thanh toán này đã được hủy và sẽ không hiển thị trong lịch sử đơn hàng của bạn.
                      </p>
                      <Link
                        to="/shop"
                        className="block w-full text-center bg-black text-white border border-black rounded-none py-3 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#222222] transition-colors"
                      >
                        QUAY LẠI CỬA HÀNG
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div
                        className={`p-4 space-y-1.5 border-0 rounded-none ${
                          isOrderPaid ? 'bg-emerald-50' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                              isOrderPaid ? 'text-emerald-800' : 'text-[#9E3E24]'
                            }`}
                          >
                            {isOrderPaid && <CheckCircle2 size={14} aria-hidden="true" />}
                            {isOrderPaid ? 'ĐÃ THANH TOÁN' : 'CHỜ THANH TOÁN'}
                          </span>
                          <span className="text-[10px] uppercase text-[#555555]">
                            #{confirmedOrder.orderCode}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#333333]">
                          {isOrderPaid
                            ? 'Thanh toán thành công! Đơn hàng đã được xác nhận và email xác nhận đã được gửi tới bạn.'
                            : 'Quét mã QR bên dưới bằng ứng dụng ngân hàng để hoàn tất thanh toán.'}
                        </p>
                      </div>

                      <PaymentQrCard
                        order={confirmedOrder}
                        mode="customer"
                        hideAmount
                        onOrderUpdated={setConfirmedOrder}
                      />

                      <div className="flex flex-col gap-2">
                        {confirmedOrder.publicAccessToken && (
                          <Link
                            to={`/order/${confirmedOrder.orderCode}?token=${confirmedOrder.publicAccessToken}`}
                            className="w-full text-center border-0 rounded-none bg-white text-[#111111] hover:bg-[#111111] hover:text-white py-3 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors"
                          >
                            XEM CHI TIẾT ĐƠN HÀNG →
                          </Link>
                        )}
                        <Link
                          to="/shop"
                          className="w-full text-center border-0 rounded-none bg-[#EFEFEF] text-[#111111] hover:bg-[#E0E0E0] py-3 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors"
                        >
                          TIẾP TỤC MUA SẮM
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
