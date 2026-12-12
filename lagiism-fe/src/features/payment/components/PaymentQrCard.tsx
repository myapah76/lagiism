import axios from 'axios';
import { Clock, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { adminService } from '../../../services/admin.service';
import { userService } from '../../../services/user.service';
import { OrderDto } from '../../../types/api';
import { formatVND } from '../../../utils/storeLogic';

function computeRemainingSeconds(expiredAt?: string | null): number | null {
  if (!expiredAt) return null;
  const targetMs = Date.parse(expiredAt);
  if (Number.isNaN(targetMs)) return null;
  return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface PaymentQrCardProps {
  order: OrderDto;
  mode: 'admin' | 'customer';
  hideAmount?: boolean;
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
    (paymentStatus === 'PENDING' || paymentStatus === 'EXPIRED') &&
    status !== 'CANCELLED' &&
    status !== 'DELIVERED'
  );
}

export function PaymentQrCard({
  order,
  mode,
  hideAmount = false,
  onOrderUpdated,
}: PaymentQrCardProps) {
  const [syncing, setSyncing] = useState(false);
  const [recreating, setRecreating] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() =>
    computeRemainingSeconds(order.payosExpiredAt)
  );
  const autoExpiredSyncRef = useRef<string | null>(null);

  const paymentStatus = (order.paymentStatus || 'PENDING').toUpperCase();
  const isTimerExpired = remainingSeconds !== null && remainingSeconds <= 0;
  const isExpired = paymentStatus === 'EXPIRED' || isTimerExpired;
  const pending = isPendingTransferOrder(order);

  // Sync and tick live MM:SS countdown every second based on order.payosExpiredAt
  useEffect(() => {
    const initial = computeRemainingSeconds(order.payosExpiredAt);
    setRemainingSeconds(initial);
    if (initial === null || initial <= 0 || paymentStatus === 'EXPIRED' || !pending) {
      return;
    }
    const timer = window.setInterval(() => {
      const next = computeRemainingSeconds(order.payosExpiredAt);
      setRemainingSeconds(next);
      if (next !== null && next <= 0) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order.payosExpiredAt, order.payosOrderCode, paymentStatus, pending]);

  // Immediately notify backend when the 20-minute countdown hits 00:00 so PayOS link is cancelled right away
  useEffect(() => {
    if (!pending || !isTimerExpired || paymentStatus === 'EXPIRED') return;
    const key = `${order.orderCode}-${order.payosOrderCode || ''}`;
    if (autoExpiredSyncRef.current === key) return;
    autoExpiredSyncRef.current = key;
    const syncCall =
      mode === 'admin'
        ? adminService.syncOrderPayment(order.id)
        : userService.syncOrderPayment(order.orderCode);
    syncCall
      .then((updated) => onOrderUpdated?.(updated))
      .catch(() => {
        // Backend scheduler also sweeps overdue QRs every 60s
      });
  }, [
    mode,
    pending,
    isTimerExpired,
    paymentStatus,
    order.id,
    order.orderCode,
    order.payosOrderCode,
    onOrderUpdated,
  ]);

  // Auto-poll payment status every 5s in customer mode while PENDING
  useEffect(() => {
    if (mode !== 'customer' || !pending || isExpired || !order.payosQrCode) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const updated = await userService.syncOrderPayment(order.orderCode);
        if (!active) return;
        if (
          (updated.paymentStatus || '').toUpperCase() !== paymentStatus
        ) {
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
  }, [mode, pending, isExpired, order.orderCode, order.payosQrCode, paymentStatus, onOrderUpdated]);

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
      const nextStatus = (updated.paymentStatus || '').toUpperCase();
      if (nextStatus === 'PAID') {
        setStatusMessage('Đã xác nhận thanh toán.');
      } else if (nextStatus === 'EXPIRED') {
        setStatusMessage('Mã QR đã hết hạn. Bạn có thể tạo lại mã QR hoặc hủy đơn hàng.');
      } else if (updated.payosQrCode) {
        setStatusMessage('Chưa nhận được chuyển khoản. Vui lòng thử lại sau vài giây.');
      } else {
        setStatusMessage('Chưa thể tạo mã QR. Vui lòng thử lại.');
      }
      onOrderUpdated?.(updated);
    } catch (err) {
      setErrorMessage(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Không thể kiểm tra trạng thái thanh toán.'
          : 'Không thể kiểm tra trạng thái thanh toán.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleRecreateQr = async () => {
    setRecreating(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const updated = await userService.recreateOrderPaymentQr(order.orderCode);
      setStatusMessage('Đã tạo lại mã QR mới.');
      onOrderUpdated?.(updated);
    } catch (err) {
      setErrorMessage(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Không thể tạo lại mã QR.'
          : 'Không thể tạo lại mã QR.'
      );
    } finally {
      setRecreating(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order.publicAccessToken) return;
    setCancelling(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const updated = await userService.cancelPublicOrder(
        order.orderCode,
        order.publicAccessToken
      );
      onOrderUpdated?.(updated);
    } catch (err) {
      setErrorMessage(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Không thể hủy đơn hàng.'
          : 'Không thể hủy đơn hàng.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="bg-white border-0 rounded-none p-4 space-y-4">
      {isExpired ? (
        /* Expired QR State: Recreate QR or Cancel Order */
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase text-[#9E3E24]">
            MÃ QR THANH TOÁN ĐÃ HẾT HẠN
          </p>
          <p className="text-xs text-[#555555] leading-relaxed">
            Mã QR cũ đã bị vô hiệu hóa để tránh chuyển khoản nhầm. Bạn có thể tạo lại mã QR mới
            (hiệu lực 20 phút) hoặc hủy đơn hàng này.
          </p>
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={recreating || cancelling}
              onClick={handleRecreateQr}
              className="w-full inline-flex items-center justify-center gap-1.5 border border-black rounded-none bg-black text-white px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <RefreshCw size={12} className={recreating ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{recreating ? 'ĐANG TẠO LẠI QR...' : 'TẠO LẠI MÃ QR — TIẾP TỤC THANH TOÁN'}</span>
            </button>
            {mode === 'customer' && order.publicAccessToken && (
              <button
                type="button"
                disabled={recreating || cancelling}
                onClick={handleCancelOrder}
                className="w-full border-0 rounded-none bg-[#F5F5F5] text-[#111111] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#EAEAEA] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {cancelling ? 'ĐANG HỦY ĐƠN HÀNG...' : 'HỦY ĐƠN HÀNG'}
              </button>
            )}
          </div>
        </div>
      ) : order.payosQrCode ? (
        <div className="flex flex-col items-center space-y-4">
          {/* Recipient, Account Info & Live 20-Minute Countdown */}
          <div className="w-full space-y-1.5 text-xs">
            {remainingSeconds !== null && (
              <div className="flex items-baseline justify-between gap-3 bg-[#F5F5F5] px-3 py-2 border-0 rounded-none">
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.06em] text-[#6E6D68]">
                  <Clock size={12} aria-hidden="true" />
                  <span>Hiệu lực mã QR</span>
                </span>
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    remainingSeconds <= 60 ? 'text-[#9E3E24]' : 'text-[#111111]'
                  }`}
                >
                  {formatCountdown(remainingSeconds)}
                </span>
              </div>
            )}
            {order.payosAccountName && (
              <div className="flex items-baseline justify-between gap-3 bg-[#F5F5F5] px-3 py-2 border-0 rounded-none">
                <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E6D68]">
                  Người nhận
                </span>
                <span className="text-xs font-bold uppercase text-[#111111] text-right">
                  {order.payosAccountName}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 bg-[#F5F5F5] px-3 py-2 border-0 rounded-none">
              <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E6D68]">
                Số tài khoản
              </span>
              <span className="text-xs font-bold text-[#111111]">
                08070652005
              </span>
            </div>
            {!hideAmount && (
              <div className="flex items-baseline justify-between gap-3 bg-[#F5F5F5] px-3 py-2 border-0 rounded-none">
                <span className="text-[10px] uppercase tracking-[0.06em] text-[#6E6D68]">
                  Số tiền
                </span>
                <span className="text-sm font-bold text-[#111111]">
                  {formatVND(order.totalVnd)}
                </span>
              </div>
            )}
          </div>

          {/* Centered QR Code */}
          <div className="bg-white p-2 border-0 rounded-none">
            <QRCodeSVG
              value={order.payosQrCode}
              size={184}
              level="M"
              includeMargin={false}
            />
          </div>

          <p className="text-[11px] text-[#6E6D68] text-center leading-snug">
            Mã QR chỉ có hiệu lực trong 20 phút. Vui lòng không chuyển khoản bằng mã đã hết hạn.
          </p>

          {/* Primary Confirm Button Directly Below QR */}
          <div className="w-full space-y-2">
            <button
              type="button"
              disabled={syncing || cancelling}
              onClick={handleSync}
              className="w-full inline-flex items-center justify-center gap-1.5 border border-black rounded-none bg-black text-white px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{syncing ? 'ĐANG KIỂM TRA...' : 'XÁC NHẬN THANH TOÁN'}</span>
            </button>

            {mode === 'customer' && order.publicAccessToken && (
              <button
                type="button"
                disabled={syncing || cancelling}
                onClick={handleCancelOrder}
                className="w-full border-0 rounded-none bg-[#F5F5F5] text-[#6E6D68] hover:text-[#111111] hover:bg-[#EAEAEA] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.08em] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {cancelling ? 'ĐANG HỦY...' : 'HỦY ĐƠN HÀNG'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-xs">
          <p className="text-[#555555]">
            {mode === 'admin'
              ? 'Chưa có mã QR cho đơn hàng này.'
              : 'Đang tạo mã QR chuyển khoản...'}
          </p>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="w-full inline-flex items-center justify-center gap-1.5 border border-black rounded-none bg-black text-white px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
            <span>
              {syncing
                ? 'ĐANG XỬ LÝ...'
                : mode === 'admin'
                  ? 'TẠO MÃ QR'
                  : 'TẢI LẠI QR'}
            </span>
          </button>
        </div>
      )}

      {statusMessage && (
        <p className="text-[11px] text-[#333333] text-center">{statusMessage}</p>
      )}
      {errorMessage && (
        <p className="text-[11px] text-red-700 text-center">{errorMessage}</p>
      )}
    </div>
  );
}
