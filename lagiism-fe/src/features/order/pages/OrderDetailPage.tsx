import axios from 'axios';
import { ArrowLeft, ExternalLink, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { PaymentQrCard } from '../../payment/components/PaymentQrCard';
import { userService } from '../../../services/user.service';
import { OrderDto } from '../../../types/api';
import { getOrderStatusBadgeClass } from '../../../utils/orderStatus';
import { formatVND } from '../../../utils/storeLogic';

export function OrderDetailPage() {
  const { orderCode } = useParams<{ orderCode: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderCode || !token) {
      setError('Invalid or missing order access link.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    userService
      .getPublicOrder(orderCode, token)
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          axios.isAxiosError(err)
            ? err.response?.data?.message || 'Order not found or link expired.'
            : 'Order not found or link expired.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderCode, token]);

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111]">
      <header className="border-b border-[#111111] bg-[#F4F3EF]">
        <div className="max-w-4xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
          <Link
            to="/"
            className="text-xl font-black uppercase tracking-[-0.04em] text-[#0E0E0E]"
          >
            LAGIISM
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] hover:text-[#9E3E24] transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>BACK TO STORE</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 md:px-8 py-10 md:py-14">
        {loading ? (
          <div className="border border-[#111111] bg-white p-12 text-center font-mono text-xs uppercase tracking-[0.12em] text-[#6E6D68]">
            LOADING ORDER DETAILS...
          </div>
        ) : error || !order ? (
          <div className="border border-[#111111] bg-white p-10 md:p-14 text-center space-y-4">
            <Package size={24} className="mx-auto text-[#6E6D68]" aria-hidden="true" />
            <h1 className="text-xl font-black uppercase tracking-[-0.02em]">
              ORDER NOT FOUND
            </h1>
            <p className="font-mono text-xs text-[#6E6D68] max-w-md mx-auto">
              {error || 'Please use the link sent to your email to view this order.'}
            </p>
            <Link
              to="/"
              className="inline-block mt-2 bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors"
            >
              RETURN TO STOREFRONT
            </Link>
          </div>
        ) : (
          <div className="border border-[#111111] bg-white p-6 md:p-8 space-y-6">
            {/* Header */}
            <div className="border-b border-[#111111] pb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6D68]">
                  ORDER DETAILS // {new Date(order.createdAt).toLocaleString('vi-VN')}
                </p>
                <h1 className="text-2xl md:text-3xl font-black uppercase tracking-[-0.03em] mt-1">
                  {order.orderCode}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {order.paymentStatus && (
                  <span
                    className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                      order.paymentStatus.toUpperCase() === 'PAID'
                        ? 'border-green-600 bg-green-100 text-green-800'
                        : 'border-amber-600 bg-amber-100 text-amber-800'
                    }`}
                  >
                    {order.paymentMethod} · {order.paymentStatus}
                  </span>
                )}
                <span
                  className={`border px-3 py-1 font-mono text-xs font-bold uppercase ${getOrderStatusBadgeClass(order.status)}`}
                >
                  {order.status}
                </span>
              </div>
            </div>

            {/* Pending Payment QR */}
            <PaymentQrCard order={order} mode="customer" onOrderUpdated={setOrder} />

            {/* Recipient & Shipping Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="border border-[#D4D2CA] p-4 space-y-1.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#6E6D68]">
                  RECIPIENT &amp; DELIVERY
                </p>
                <p className="font-bold text-sm">{order.recipientName}</p>
                <p className="font-mono">{order.recipientPhone}</p>
                {(order.recipientEmail || order.userEmail) && (
                  <p className="font-mono text-[#555555]">
                    {order.recipientEmail || order.userEmail}
                  </p>
                )}
                <p className="text-[#333333] pt-1">
                  {order.shippingAddress}
                  {order.shippingCity ? `, ${order.shippingCity}` : ''}
                </p>
              </div>

              <div className="border border-[#D4D2CA] p-4 space-y-1.5 font-mono">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#6E6D68]">
                  PAYMENT &amp; SHIPPING
                </p>
                <p>
                  <span className="text-[#6E6D68]">PAYMENT:</span>{' '}
                  <span className="font-bold">
                    {order.paymentMethod === 'COD' ? 'CASH ON DELIVERY' : 'BANK TRANSFER'}
                  </span>
                </p>
                {order.estimatedDeliveryText && (
                  <p className="pt-1">
                    <span className="text-[#6E6D68]">EST. DELIVERY:</span>{' '}
                    <span className={`font-bold ${order.hasPreOrder ? 'text-[#9E3E24]' : ''}`}>
                      {order.estimatedDeliveryText}
                    </span>
                  </p>
                )}
                {order.voucherCode && (order.discountVnd || 0) > 0 && (
                  <p className="pt-1">
                    <span className="text-[#6E6D68]">VOUCHER:</span>{' '}
                    <span className="font-bold text-emerald-800">
                      {order.voucherCode} (-{formatVND(order.discountVnd || 0)})
                    </span>
                  </p>
                )}
                {order.shippingCode && (
                  <p className="pt-1">
                    <span className="text-[#6E6D68]">TRACKING CODE:</span>{' '}
                    <span className="font-bold">{order.shippingCode}</span>
                  </p>
                )}
                {order.trackingUrl && (
                  <p className="pt-1">
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 underline text-[#9E3E24] font-bold hover:opacity-80"
                    >
                      <span>TRACK PACKAGE</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </p>
                )}
                {order.note && (
                  <p className="pt-1 font-sans text-xs text-[#333333]">
                    <span className="font-mono text-[10px] text-[#6E6D68] uppercase">NOTE: </span>
                    {order.note}
                  </p>
                )}
              </div>
            </div>

            {/* Items */}
            <div className="border border-[#111111]">
              <div className="bg-[#F4F4F4] px-4 py-2 border-b border-[#111111] font-mono text-[10px] font-bold uppercase tracking-[0.08em]">
                ITEMS ({order.items.length})
              </div>
              <div className="divide-y divide-[#E0E0E0]">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold uppercase">{item.productName}</span>
                      <span className="ml-2 font-mono text-[11px] text-[#6E6D68]">
                        SIZE {item.size} × {item.quantity}
                      </span>
                    </div>
                    <span className="font-mono font-bold shrink-0">
                      {formatVND(item.unitPriceVnd * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-[#111111] bg-[#FAFAFA] flex items-center justify-between font-mono text-xs font-bold">
                <span>TOTAL</span>
                <span>{formatVND(order.totalVnd)}</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
