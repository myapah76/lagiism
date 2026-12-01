import axios from 'axios';
import { QrCode, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { adminService } from '../../../services/admin.service';
import { userService } from '../../../services/user.service';
import { OrderDto } from '../../../types/api';
import { formatVND } from '../../../utils/storeLogic';

interface PaymentQrCardProps {
  order: OrderDto;
  mode: 'admin' | 'customer';
  onOrderUpdated?: (updated: OrderDto) => void;
}

export function isTransferPayment(method?: string | null): boolean {
  const upper = (method || '').trim().toUpperCase();
  return upper === 'BANK' || upper === 'PAYOS' || upper === 'TRANSFER';
}

export function isPendingTransferOrder(order: OrderDto): boolean {
  const status = (order.status || '').toUpperCase();
  const paymentStatus = (order.paymentStatus || 'PENDING').toUpperCase();
  return (
    isTransferPayment(order.paymentMethod) &&
    paymentStatus === 'PENDING' &&
    status !== 'CANCELLED' &&
    status !== 'DELIVERED'
  );
}

export function PaymentQrCard({ order, mode, onOrderUpdated }: PaymentQrCardProps) {
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pending = isPendingTransferOrder(order);

  // Auto-poll payment status every 5s in customer mode so scanning QR confirms automatically
  useEffect(() => {
    if (mode !== 'customer' || !pending || !order.payosQrCode) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const updated = await userService.syncOrderPayment(order.orderCode);
        if (!active) return;
        if ((updated.paymentStatus || '').toUpperCase() !== (order.paymentStatus || '').toUpperCase()) {
          onOrderUpdated?.(updated);
        }
      } catch {
        // Silent retry on next poll interval
      }
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [mode, pending, order.orderCode, order.payosQrCode, order.paymentStatus, onOrderUpdated]);

  if (!pending) {
    return null;
  }

  const handleSync = async () => {
    setSyncing(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const updated =
        mode === 'admin'
          ? await adminService.syncOrderPayment(order.id)
          : await userService.syncOrderPayment(order.orderCode);
      if ((updated.paymentStatus || '').toUpperCase() === 'PAID') {
        setStatusMessage('Payment confirmed.');
      } else if (updated.payosQrCode) {
        setStatusMessage('Payment is still pending. QR is up to date.');
      } else {
        setStatusMessage('Payment QR could not be generated. Please try again.');
      }
      onOrderUpdated?.(updated);
    } catch (err) {
      setErrorMessage(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Unable to verify payment status.'
          : 'Unable to verify payment status.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="border border-amber-600 bg-amber-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-600/30 pb-2">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-amber-900">
          <QrCode size={14} aria-hidden="true" />
          <span>PAYMENT · PENDING</span>
        </div>
        <span className="font-mono text-xs font-bold text-black">
          {formatVND(order.totalVnd)}
        </span>
      </div>

      {order.payosQrCode ? (
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="border border-black bg-white p-2.5 shrink-0">
            <QRCodeSVG
              value={order.payosQrCode}
              size={168}
              level="M"
              includeMargin={false}
            />
          </div>
          <div className="flex-1 space-y-2.5 text-xs">
            <p className="text-[#222222] leading-relaxed">
              Scan with any banking app to pay{' '}
              <strong className="font-mono">{formatVND(order.totalVnd)}</strong> for{' '}
              <strong className="font-mono">{order.orderCode}</strong>.
            </p>
            {order.payosOrderCode && (
              <p className="font-mono text-[10px] uppercase text-[#555555]">
                PAYMENT REF: #{order.payosOrderCode}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={syncing}
                onClick={handleSync}
                className="inline-flex items-center gap-1.5 border border-black bg-black text-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 cursor-pointer transition-colors"
              >
                <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{syncing ? 'CHECKING...' : 'VERIFY PAYMENT'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-amber-900">
            {mode === 'admin'
              ? 'No payment QR generated for this order yet.'
              : 'Payment QR is being prepared. Click below to refresh.'}
          </p>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-1.5 border border-black bg-black text-white px-3 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-[#9E3E24] hover:border-[#9E3E24] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
            <span>
              {syncing
                ? 'PROCESSING...'
                : mode === 'admin'
                  ? 'GENERATE PAYMENT QR'
                  : 'REFRESH QR'}
            </span>
          </button>
        </div>
      )}

      {statusMessage && (
        <p className="font-mono text-[10px] uppercase text-amber-950">{statusMessage}</p>
      )}
      {errorMessage && (
        <p className="font-mono text-[10px] uppercase text-red-700">{errorMessage}</p>
      )}
    </div>
  );
}
