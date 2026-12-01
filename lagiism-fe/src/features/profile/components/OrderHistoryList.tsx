import { PaymentQrCard } from '../../payment/components/PaymentQrCard';
import { OrderDto } from '../../../types/api';
import { getOrderStatusBadgeClass } from '../../../utils/orderStatus';
import { formatVND } from '../../../utils/storeLogic';

interface OrderHistoryListProps {
  orders: OrderDto[];
  onOrderUpdated: (updated: OrderDto) => void;
  onExploreShop: () => void;
}

export function OrderHistoryList({
  orders,
  onOrderUpdated,
  onExploreShop,
}: OrderHistoryListProps) {
  if (orders.length === 0) {
    return (
      <div className="border border-[#111111] bg-white p-12 md:p-16 text-center">
        <p className="font-mono text-xs uppercase font-bold tracking-[0.08em] text-[#111111]">
          NO ORDERS IN YOUR ARCHIVE YET
        </p>
        <p className="font-mono text-[11px] text-[#6E6D68] mt-2 max-w-md mx-auto">
          Completed orders will appear here with shipping details, item specs, and fulfillment status.
        </p>
        <button
          type="button"
          onClick={onExploreShop}
          className="mt-6 min-h-[44px] bg-[#0E0E0E] text-[#F4F3EF] border border-[#111111] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#9E3E24] hover:border-[#9E3E24] transition-colors cursor-pointer"
        >
          EXPLORE COLLECTION
        </button>
      </div>
    );
  }

  return (
    <>
      {orders.map((order) => (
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
            <div className="flex flex-wrap items-center gap-2">
              {order.paymentStatus && (
                <span
                  className={`border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                    order.paymentStatus.toUpperCase() === 'PAID'
                      ? 'border-green-600 bg-green-100 text-green-800'
                      : 'border-amber-600 bg-amber-100 text-amber-800'
                  }`}
                >
                  {order.paymentMethod} · {order.paymentStatus}
                </span>
              )}
              <span
                className={`border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${getOrderStatusBadgeClass(order.status)}`}
              >
                {order.status}
              </span>
            </div>
          </div>

          <div className="mt-4">
            <PaymentQrCard
              order={order}
              mode="customer"
              onOrderUpdated={onOrderUpdated}
            />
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
      ))}
    </>
  );
}
