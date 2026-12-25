import axios from 'axios';
import { AlertTriangle, CheckCircle2, ExternalLink, ImagePlus, Pencil, Ruler, Trash2, Truck, X } from 'lucide-react';
import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { PaymentQrCard } from '../../../payment/components/PaymentQrCard';
import { adminService } from '../../../../services/admin.service';
import { useAuthStore } from '../../../../stores/auth.store';
import { OrderDto, ProductDto } from '../../../../types/api';
import { getOrderStatusBadgeClass } from '../../../../utils/orderStatus';
import { getPlatformColorTheme } from '../../../../utils/platformColors';
import { formatVND } from '../../../../utils/storeLogic';

export const NEXT_STATUS_RULE: Record<string, { next: string; label: string } | undefined> = {
  PENDING: { next: 'CONFIRMED', label: 'CONFIRM' },
  CONFIRMED: { next: 'SHIPPING', label: 'SHIPPING' },
  SHIPPING: { next: 'DELIVERED', label: 'DELIVERED' },
};

const NON_CANCEL_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'] as const;

interface AdminOrderDetailModalProps {
  order: OrderDto | null;
  products?: ProductDto[];
  onClose: () => void;
  onUpdated: (updated: OrderDto, message: string) => void;
  onDeleted?: (orderId: number, orderCode: string) => void;
}

export function AdminOrderDetailModal({
  order,
  products = [],
  onClose,
  onUpdated,
  onDeleted,
}: AdminOrderDetailModalProps) {
  const currentUser = useAuthStore((s) => s.user);
  const isAdmin =
    currentUser?.role === 'ADMIN' || (currentUser?.roles || []).includes('ADMIN');

  const [shippingCode, setShippingCode] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [savingTracking, setSavingTracking] = useState(false);
  const [editingCustomerInfo, setEditingCustomerInfo] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [updateUserProfile, setUpdateUserProfile] = useState(false);
  const [pendingConfirmCustomerSave, setPendingConfirmCustomerSave] = useState(false);
  const [savingCustomerInfo, setSavingCustomerInfo] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [pendingConfirmStatus, setPendingConfirmStatus] = useState<string | null>(null);
  const [pendingConfirmMarkPaid, setPendingConfirmMarkPaid] = useState(false);
  const [proofImages, setProofImages] = useState<Array<{ url: string; publicId?: string }>>([]);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [draggingProof, setDraggingProof] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [proofUploadError, setProofUploadError] = useState<string | null>(null);
  const [pendingConfirmDelete, setPendingConfirmDelete] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [resizingMode, setResizingMode] = useState(false);
  const [resizeDraftSizes, setResizeDraftSizes] = useState<Record<number, string>>({});
  const [resizeNote, setResizeNote] = useState('');
  const [savingResize, setSavingResize] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setShippingCode(order.shippingCode || '');
    setTrackingUrl(order.trackingUrl || '');
    setRecipientName(order.recipientName || '');
    setRecipientPhone(order.recipientPhone || '');
    setRecipientEmail(order.recipientEmail || order.userEmail || '');
    setShippingAddress(order.shippingAddress || '');
    setShippingCity(order.shippingCity || '');
    setUpdateUserProfile(false);
    setEditingCustomerInfo(false);
    setPendingConfirmCustomerSave(false);
    setPendingConfirmStatus(null);
    setPendingConfirmMarkPaid(false);
    setProofImages([]);
    setProofUploadError(null);
    setPendingConfirmDelete(false);
    setDeleteConfirmInput('');
    setDeleteError(null);
    setResizingMode(false);
    setResizeDraftSizes({});
    setResizeNote(order.resizeNote || '');
    setHoldProgress(0);
    setLocalError(null);
    setLocalNotice(null);
  }, [
    order?.id,
    order?.shippingCode,
    order?.trackingUrl,
    order?.recipientName,
    order?.recipientPhone,
    order?.recipientEmail,
    order?.shippingAddress,
    order?.shippingCity,
  ]);

  useEffect(() => {
    if (!order) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingConfirmDelete) {
          setPendingConfirmDelete(false);
        } else if (pendingConfirmMarkPaid) {
          setPendingConfirmMarkPaid(false);
        } else if (pendingConfirmCustomerSave) {
          setPendingConfirmCustomerSave(false);
        } else if (pendingConfirmStatus) {
          setPendingConfirmStatus(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [order, pendingConfirmDelete, pendingConfirmMarkPaid, pendingConfirmStatus, pendingConfirmCustomerSave, onClose]);

  // Allow Ctrl+V / Cmd+V pasting a payment proof screenshot directly when the Mark Paid alert is open
  useEffect(() => {
    if (!order || !pendingConfirmMarkPaid || !isAdmin) return;
    const onPaste = (e: ClipboardEvent) => {
      if (uploadingProof || markingPaid) return;
      const clipboard = e.clipboardData;
      if (!clipboard) return;

      let pastedFile: File | null = null;
      if (clipboard.items) {
        for (let i = 0; i < clipboard.items.length; i++) {
          const item = clipboard.items[i];
          if (item.kind === 'file' && item.type.startsWith('image/')) {
            pastedFile = item.getAsFile();
            break;
          }
        }
      }
      if (!pastedFile && clipboard.files && clipboard.files.length > 0) {
        const first = clipboard.files[0];
        if (first.type.startsWith('image/')) {
          pastedFile = first;
        }
      }

      if (pastedFile) {
        e.preventDefault();
        void handleUploadProofFiles([pastedFile]);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [order, pendingConfirmMarkPaid, isAdmin, uploadingProof, markingPaid]);

  if (!order) return null;

  const currentStatus = order.status.toUpperCase();
  const nextRule = NEXT_STATUS_RULE[currentStatus];

  const executeStatusUpdate = async (targetStatus: string) => {
    setUpdatingStatus(true);
    setLocalError(null);
    setLocalNotice(null);
    try {
      const updated = await adminService.updateOrderStatus(order.id, targetStatus);
      setPendingConfirmStatus(null);
      setLocalNotice(`Status updated to ${updated.status}.`);
      onUpdated(updated, `Order ${updated.orderCode} updated to ${updated.status}.`);
    } catch (err) {
      setLocalError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update status.'
          : 'Failed to update status.'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRequestStatusChange = (targetStatus: string) => {
    if (targetStatus === currentStatus) return;
    setLocalError(null);
    setLocalNotice(null);

    // Rule 1: Cancel ALWAYS requires confirmation modal
    if (targetStatus === 'CANCELLED') {
      setPendingConfirmStatus('CANCELLED');
      return;
    }

    // Rule 2: Normal forward step applies immediately without confirmation
    if (nextRule && nextRule.next === targetStatus) {
      executeStatusUpdate(targetStatus);
      return;
    }

    // Rule 3: Any status change against the progression rule requires confirmation modal
    setPendingConfirmStatus(targetStatus);
  };

  const handleSaveTracking = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTracking(true);
    setLocalError(null);
    setLocalNotice(null);
    try {
      const updated = await adminService.updateOrderTracking(order.id, {
        shippingCode: shippingCode.trim() || undefined,
        trackingUrl: trackingUrl.trim() || undefined,
      });
      setLocalNotice('Shipping code and tracking link saved.');
      onUpdated(updated, `Shipping tracking updated for ${updated.orderCode}.`);
    } catch (err) {
      setLocalError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to save shipping tracking.'
          : 'Failed to save shipping tracking.'
      );
    } finally {
      setSavingTracking(false);
    }
  };

  const isCustomerInfoValid =
    recipientName.trim().length > 0 &&
    recipientPhone.trim().length > 0 &&
    shippingAddress.trim().length > 0 &&
    (!recipientEmail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim()));

  const handleRequestSaveCustomerInfo = (e: FormEvent) => {
    e.preventDefault();
    if (!isCustomerInfoValid) return;
    setLocalError(null);
    setLocalNotice(null);
    setPendingConfirmCustomerSave(true);
  };

  const executeSaveCustomerInfo = async () => {
    setSavingCustomerInfo(true);
    setLocalError(null);
    setLocalNotice(null);
    try {
      const syncProfile = Boolean(order.userId) && updateUserProfile;
      const updated = await adminService.updateOrderCustomerInfo(order.id, {
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        recipientEmail: recipientEmail.trim() || undefined,
        shippingAddress: shippingAddress.trim(),
        shippingCity: shippingCity.trim() || undefined,
        updateUserProfile: syncProfile,
      });
      setPendingConfirmCustomerSave(false);
      setEditingCustomerInfo(false);
      const msg = syncProfile
        ? `Customer info updated on ${updated.orderCode} and synced to user's actual profile.`
        : `Customer info updated on ${updated.orderCode} (user profile unchanged).`;
      setLocalNotice(msg);
      onUpdated(updated, msg);
    } catch (err) {
      setPendingConfirmCustomerSave(false);
      setLocalError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to update customer information.'
          : 'Failed to update customer information.'
      );
    } finally {
      setSavingCustomerInfo(false);
    }
  };

  const handleUploadProofFiles = async (inputFiles: FileList | File[] | null | undefined) => {
    if (!inputFiles || inputFiles.length === 0) return;
    const files = Array.from(inputFiles).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setProofUploadError('Please upload image files (JPG, PNG, WEBP).');
      return;
    }
    setUploadingProof(true);
    setProofUploadError(null);
    try {
      const uploadedItems: Array<{ url: string; publicId?: string }> = [];
      for (const file of files) {
        const uploaded = await adminService.uploadImage(file, 'payment-proofs');
        uploadedItems.push({ url: uploaded.secureUrl, publicId: uploaded.publicId });
      }
      setProofImages((prev) => [...prev, ...uploadedItems]);
    } catch (err) {
      setProofUploadError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to upload payment proof image.'
          : 'Failed to upload payment proof image.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  const handleProofDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDraggingProof(false);
    void handleUploadProofFiles(e.dataTransfer.files);
  };

  const openMarkPaidModal = () => {
    const existingUrls =
      order.paymentProofImageUrls && order.paymentProofImageUrls.length > 0
        ? order.paymentProofImageUrls
        : order.paymentProofImageUrl
          ? [order.paymentProofImageUrl]
          : [];
    setProofImages(existingUrls.map((url) => ({ url })));
    setProofUploadError(null);
    setPendingConfirmMarkPaid(true);
  };

  const executeMarkAsPaid = async () => {
    const urls = proofImages.map((img) => img.url.trim()).filter(Boolean);
    if (urls.length === 0) {
      setProofUploadError('At least 1 payment proof image is required before confirming.');
      return;
    }
    setMarkingPaid(true);
    setProofUploadError(null);
    setLocalError(null);
    setLocalNotice(null);
    try {
      const updated = await adminService.markOrderPaid(order.id, {
        paymentProofImageUrl: urls[0],
        paymentProofPublicId: proofImages[0]?.publicId || undefined,
        paymentProofImageUrls: urls,
      });
      setPendingConfirmMarkPaid(false);
      setProofImages([]);
      const msg = `Order ${updated.orderCode} manually marked as PAID (${urls.length} proof image${urls.length > 1 ? 's' : ''}).`;
      setLocalNotice(msg);
      onUpdated(updated, msg);
    } catch (err) {
      setProofUploadError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to mark order as PAID.'
          : 'Failed to mark order as PAID.'
      );
    } finally {
      setMarkingPaid(false);
    }
  };

  const executeDeleteOrder = async () => {
    if (deleteConfirmInput.trim().toUpperCase() !== order.orderCode.toUpperCase()) {
      setDeleteError(`Please type "${order.orderCode}" exactly to confirm permanent deletion.`);
      return;
    }
    setDeletingOrder(true);
    setDeleteError(null);
    try {
      await adminService.deleteOrder(order.id);
      setPendingConfirmDelete(false);
      setDeleteConfirmInput('');
      if (onDeleted) {
        onDeleted(order.id, order.orderCode);
      } else {
        onClose();
      }
    } catch (err) {
      setDeleteError(
        axios.isAxiosError(err)
          ? err.response?.data?.message || 'Failed to delete order.'
          : 'Failed to delete order.'
      );
    } finally {
      setDeletingOrder(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Order details for ${order.orderCode}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pendingConfirmStatus) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-3xl bg-white text-black border border-black p-6 md:p-8 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close order details"
          className="absolute top-4 right-4 p-1.5 border border-transparent hover:border-black cursor-pointer"
        >
          <X size={18} aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="border-b border-black pb-4 pr-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
              ORDER DETAILS // {new Date(order.createdAt).toLocaleString('vi-VN')}
            </p>
            <h3 className="text-2xl font-black uppercase tracking-[-0.03em] mt-1">
              {order.orderCode}
            </h3>
          </div>
          <span
            className={`px-3 py-1 font-mono text-xs font-bold uppercase border ${getOrderStatusBadgeClass(currentStatus)}`}
          >
            {currentStatus}
          </span>
        </div>

        {localNotice && (
          <div role="status" className="border border-black bg-[#F4F4F4] px-4 py-2.5 font-mono text-xs">
            {localNotice}
          </div>
        )}
        {localError && (
          <div role="alert" className="border border-red-700 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700">
            {localError}
          </div>
        )}

        {/* Order Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="border border-[#D4D2CA] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#555555]">
                CUSTOMER &amp; SHIPPING
              </p>
              {!editingCustomerInfo ? (
                <button
                  type="button"
                  onClick={() => setEditingCustomerInfo(true)}
                  className="inline-flex items-center gap-1 border border-black bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase hover:bg-black hover:text-white cursor-pointer transition-colors"
                >
                  <Pencil size={10} aria-hidden="true" />
                  <span>EDIT INFO</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomerInfo(false);
                    setRecipientName(order.recipientName || '');
                    setRecipientPhone(order.recipientPhone || '');
                    setRecipientEmail(order.recipientEmail || order.userEmail || '');
                    setShippingAddress(order.shippingAddress || '');
                    setShippingCity(order.shippingCity || '');
                    setUpdateUserProfile(false);
                  }}
                  className="font-mono text-[10px] uppercase underline text-[#555555] hover:text-black cursor-pointer"
                >
                  CANCEL
                </button>
              )}
            </div>

            {editingCustomerInfo ? (
              <form onSubmit={handleRequestSaveCustomerInfo} className="space-y-2.5 pt-1">
                <div>
                  <label className="block font-mono text-[9px] font-bold uppercase text-[#555555] mb-0.5">
                    FULL NAME <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full border border-black bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-black"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] font-bold uppercase text-[#555555] mb-0.5">
                    EMAIL
                  </label>
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full border border-black bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs text-black"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] font-bold uppercase text-[#555555] mb-0.5">
                    PHONE <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    className="w-full border border-black bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs text-black"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] font-bold uppercase text-[#555555] mb-0.5">
                    DELIVERY ADDRESS <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full border border-black bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-black"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] font-bold uppercase text-[#555555] mb-0.5">
                    CITY (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    className="w-full border border-black bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-black"
                  />
                </div>

                {/* Toggle: Also Update Actual User Profile */}
                <div className="border border-black/30 bg-[#F4F4F4] p-2.5 space-y-1.5">
                  {order.userId ? (
                    <>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={updateUserProfile}
                        onClick={() => setUpdateUserProfile((v) => !v)}
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="font-mono text-[10px] font-bold uppercase text-black">
                          UPDATE ACTUAL USER PROFILE
                        </span>
                        <span
                          className={`px-2 py-0.5 font-mono text-[9px] font-bold uppercase border ${
                            updateUserProfile
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-[#555555] border-[#B8B6AE]'
                          }`}
                        >
                          {updateUserProfile ? 'ON' : 'OFF'}
                        </span>
                      </button>
                      <p className="font-mono text-[9px] text-[#555555] leading-relaxed">
                        {updateUserProfile
                          ? "Enabled: saves to this order AND updates the customer's actual account profile."
                          : "Disabled: saves to this order only. Customer's actual profile stays unchanged."}
                      </p>
                    </>
                  ) : (
                    <p className="font-mono text-[9px] uppercase text-[#555555]">
                      GUEST ORDER — NO LINKED USER PROFILE TO SYNC
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!isCustomerInfoValid || savingCustomerInfo}
                  className="w-full bg-black text-white py-2 font-mono text-[10px] font-bold uppercase tracking-[0.06em] hover:bg-[#222222] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {savingCustomerInfo ? 'SAVING...' : 'SAVE CUSTOMER INFO'}
                </button>
              </form>
            ) : (
              <div className="space-y-1.5">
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
            )}
          </div>

          <div className="border border-[#D4D2CA] p-4 space-y-1.5 font-mono">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#555555]">
              CHANNEL &amp; PAYMENT
            </p>
            <p className="flex items-center gap-2">
              <span className="text-[#555555]">CHANNEL:</span>
              <span
                style={getPlatformColorTheme(order.orderSource).badgeStyle}
                className="inline-flex items-center gap-1.5 border px-2 py-0.5 text-[10px] font-bold uppercase"
              >
                <span
                  className="w-2 h-2 inline-block"
                  style={{ background: getPlatformColorTheme(order.orderSource).barBackground }}
                />
                {order.orderSource}
              </span>
            </p>
            <p>
              <span className="text-[#555555]">CUSTOMER:</span>{' '}
              <span className="font-bold">{order.userId ? 'REGISTERED MEMBER' : 'GUEST'}</span>
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-[#555555]">PAYMENT:</span>{' '}
              <span className="font-bold">{order.paymentMethod}</span>
              {order.paymentStatus && (
                <span
                  className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    order.paymentStatus.toUpperCase() === 'PAID'
                      ? 'border-green-600 bg-green-100 text-green-800'
                      : 'border-amber-600 bg-amber-100 text-amber-800'
                  }`}
                >
                  {order.paymentStatus}
                </span>
              )}
              {isAdmin &&
                (order.paymentStatus || 'PENDING').toUpperCase() !== 'PAID' &&
                currentStatus !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={openMarkPaidModal}
                    className="inline-flex items-center gap-1 border border-emerald-800 bg-emerald-700 text-white px-2 py-0.5 text-[10px] font-bold uppercase hover:bg-emerald-800 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 size={11} aria-hidden="true" />
                    <span>MARK PAID</span>
                  </button>
                )}
            </p>
            {(() => {
              const savedProofs =
                order.paymentProofImageUrls && order.paymentProofImageUrls.length > 0
                  ? order.paymentProofImageUrls
                  : order.paymentProofImageUrl
                    ? [order.paymentProofImageUrl]
                    : [];
              if (savedProofs.length === 0) return null;
              return (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[10px] uppercase text-[#555555]">
                    PAYMENT PROOF ({savedProofs.length}):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedProofs.map((url, idx) => (
                      <a
                        key={`${url}-${idx}`}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 border border-black bg-[#FAFAFA] p-1 hover:bg-[#EFEFEF] transition-colors"
                      >
                        <img
                          src={url}
                          alt={`Payment proof ${idx + 1} for ${order.orderCode}`}
                          className="w-11 h-11 object-cover border border-black/20"
                        />
                        <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-bold uppercase underline">
                          #{idx + 1} <ExternalLink size={10} aria-hidden="true" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              );
            })()}
            {order.note && (
              <p className="pt-1 font-sans text-xs text-[#333333]">
                <span className="font-mono text-[10px] text-[#555555] uppercase">NOTE: </span>
                {order.note}
              </p>
            )}
          </div>
        </div>

        {/* PayOS Payment QR (when transfer payment is pending) */}
        <PaymentQrCard
          order={order}
          mode="admin"
          onOrderUpdated={(updated) =>
            onUpdated(
              updated,
              `Payment status for ${updated.orderCode}: ${updated.paymentStatus || 'PENDING'}.`
            )
          }
        />

        {/* Prominent Admin-Only Manual Payment Confirmation CTA right under QR */}
        {isAdmin &&
          (order.paymentStatus || 'PENDING').toUpperCase() !== 'PAID' &&
          currentStatus !== 'CANCELLED' && (
            <div className="border-2 border-emerald-700 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-900">
                  ADMIN MANUAL PAYMENT CONFIRMATION
                </p>
                <p className="text-xs text-[#222222] mt-0.5">
                  Already received transfer? Confirm payment as <strong>PAID</strong> by attaching
                  1 or more receipt images.
                </p>
              </div>
              <button
                type="button"
                onClick={openMarkPaidModal}
                className="inline-flex items-center justify-center gap-2 bg-emerald-700 text-white px-5 py-3 font-mono text-xs font-bold uppercase tracking-[0.06em] hover:bg-emerald-800 cursor-pointer shrink-0 transition-colors"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>CONFIRM PAYMENT (UPLOAD PROOF)</span>
              </button>
            </div>
          )}

        {/* Order Items + Resize with Hold-to-Confirm */}
        <div className="border border-black">
          <div className="bg-[#F4F4F4] px-4 py-2 border-b border-black flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em]">
              <span>ITEMS ({order.items.length})</span>
              {order.resized && (
                <span className="border border-amber-700 bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[9px] font-bold">
                  RESIZED
                </span>
              )}
            </div>
            {currentStatus !== 'CANCELLED' && (
              <button
                type="button"
                disabled={savingResize}
                onClick={() => {
                  if (resizingMode) {
                    setResizingMode(false);
                    setHoldProgress(0);
                  } else {
                    const initial: Record<number, string> = {};
                    order.items.forEach((it) => {
                      initial[it.id] = it.size;
                    });
                    setResizeDraftSizes(initial);
                    setResizeNote(order.resizeNote || '');
                    setResizingMode(true);
                  }
                }}
                className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                  resizingMode
                    ? 'border-black bg-black text-white'
                    : 'border-black bg-white text-black hover:bg-black hover:text-white'
                }`}
              >
                <Ruler size={11} aria-hidden="true" />
                <span>{resizingMode ? 'CANCEL RESIZE' : 'RESIZE ORDER'}</span>
              </button>
            )}
          </div>

          {order.resized && order.resizeNote && !resizingMode && (
            <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 font-mono text-[10px] text-amber-900">
              RESIZE NOTE: {order.resizeNote}
            </div>
          )}

          <div className="divide-y divide-[#E0E0E0]">
            {order.items.map((item) => {
              const matchedProduct = products.find(
                (p) => p.slug.toLowerCase() === item.productSlug.toLowerCase()
              );
              const sizeChoices = Array.from(
                new Set([
                  item.size,
                  ...(matchedProduct?.sizes && matchedProduct.sizes.length > 0
                    ? matchedProduct.sizes
                    : ['1', '2', '3', '4', 'S', 'M', 'L', 'XL']),
                ])
              );
              const draftSize = resizeDraftSizes[item.id] ?? item.size;
              const isItemChanged = resizingMode && draftSize !== item.size;

              return (
                <div
                  key={item.id}
                  className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                    isItemChanged ? 'bg-[#FFFBEB]' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-bold uppercase">{item.productName}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#555555]">
                      SIZE {item.size} × {item.quantity}
                    </span>
                    {item.originalSize && item.originalSize !== item.size && (
                      <span className="ml-2 font-mono text-[10px] text-amber-800 uppercase">
                        (WAS {item.originalSize})
                      </span>
                    )}
                  </div>

                  {resizingMode ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] uppercase text-[#555555]">NEW SIZE:</span>
                      <select
                        value={draftSize}
                        onChange={(e) =>
                          setResizeDraftSizes((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        aria-label={`New size for ${item.productName}`}
                        className={`border px-2 py-1 font-mono text-xs font-bold uppercase cursor-pointer ${
                          isItemChanged
                            ? 'border-amber-700 bg-amber-50 text-amber-900'
                            : 'border-black bg-white text-black'
                        }`}
                      >
                        {sizeChoices.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="font-mono font-bold shrink-0">
                      {formatVND(item.unitPriceVnd * item.quantity)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {resizingMode && (() => {
            const changedItems = order.items
              .filter((it) => (resizeDraftSizes[it.id] ?? it.size) !== it.size)
              .map((it) => ({
                orderItemId: it.id,
                newSize: resizeDraftSizes[it.id] ?? it.size,
              }));
            const hasChanges = changedItems.length > 0;

            const stopHold = () => {
              if (holdTimerRef.current) {
                window.clearInterval(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              setHoldProgress(0);
            };

            const executeResize = async () => {
              stopHold();
              if (!hasChanges || savingResize) return;
              setSavingResize(true);
              setLocalError(null);
              setLocalNotice(null);
              try {
                const updated = await adminService.resizeOrder(order.id, {
                  items: changedItems,
                  resizeNote: resizeNote.trim() || undefined,
                });
                setResizingMode(false);
                setLocalNotice(
                  `Order ${updated.orderCode} marked as RESIZED & inventory adjusted.`
                );
                onUpdated(updated, `Order ${updated.orderCode} resized & inventory updated.`);
              } catch (err) {
                setLocalError(
                  axios.isAxiosError(err)
                    ? err.response?.data?.message || 'Failed to resize order.'
                    : 'Failed to resize order.'
                );
              } finally {
                setSavingResize(false);
              }
            };

            const startHold = () => {
              if (!hasChanges || savingResize) return;
              stopHold();
              holdStartRef.current = Date.now();
              const HOLD_MS = 1200;
              holdTimerRef.current = window.setInterval(() => {
                const elapsed = Date.now() - holdStartRef.current;
                const pct = Math.min(100, Math.round((elapsed / HOLD_MS) * 100));
                setHoldProgress(pct);
                if (elapsed >= HOLD_MS) {
                  void executeResize();
                }
              }, 30);
            };

            return (
              <div className="px-4 py-3 border-t border-black bg-[#FAF9F6] space-y-2.5">
                <div>
                  <label className="block font-mono text-[10px] font-bold uppercase text-[#555555] mb-1">
                    RESIZE NOTE (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={resizeNote}
                    onChange={(e) => setResizeNote(e.target.value)}
                    placeholder="e.g. Khách đổi size 1 -> 2..."
                    className="w-full border border-black bg-white px-2.5 py-1.5 text-xs text-black"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#555555]">
                    {hasChanges
                      ? `${changedItems.length} ITEM(S) CHANGED · INVENTORY WILL AUTO-SWAP`
                      : 'SELECT A DIFFERENT SIZE ABOVE TO ENABLE RESIZE'}
                  </span>
                  <button
                    type="button"
                    disabled={!hasChanges || savingResize}
                    onPointerDown={startHold}
                    onPointerUp={stopHold}
                    onPointerLeave={stopHold}
                    onPointerCancel={stopHold}
                    className="relative overflow-hidden border-2 border-black bg-white text-black px-5 py-2.5 font-mono text-[11px] font-bold uppercase select-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 bg-amber-400 transition-[width] duration-75"
                      style={{ width: `${holdProgress}%` }}
                    />
                    <span className="relative z-10">
                      {savingResize
                        ? 'RESIZING...'
                        : holdProgress > 0
                          ? `HOLDING... ${holdProgress}%`
                          : 'HOLD TO CONFIRM RESIZE'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="px-4 py-3 border-t border-black bg-[#FAFAFA] flex items-center justify-between font-mono text-xs font-bold">
            <span>TOTAL</span>
            <span>{formatVND(order.totalVnd)}</span>
          </div>
        </div>

        {/* Shipping Code & Optional Tracking Link */}
        <form onSubmit={handleSaveTracking} className="border border-black p-4 space-y-3 bg-[#FAFAFA]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase">
              <Truck size={14} aria-hidden="true" />
              <span>SHIPPING CODE &amp; TRACKING LINK</span>
            </div>
            {order.trackingUrl && (
              <a
                href={order.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase underline text-[#9E3E24]"
              >
                <span>OPEN TRACKING</span>
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Shipping Code
              </label>
              <input
                type="text"
                value={shippingCode}
                onChange={(e) => setShippingCode(e.target.value)}
                placeholder="e.g. GHTK-84920192 / SPXVN..."
                className="w-full border border-black bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase mb-1">
                Tracking Link (Optional)
              </label>
              <input
                type="url"
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="https://i.ghtk.vn/..."
                className="w-full border border-black bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingTracking}
              className="bg-black text-white px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.06em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
            >
              {savingTracking ? 'SAVING...' : 'SAVE TRACKING'}
            </button>
          </div>
        </form>

        {/* Status Control (Free update with confirmation rules + Cancel) */}
        <div className="border border-black p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-bold uppercase">
              UPDATE STATUS
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {NON_CANCEL_STATUSES.map((st) => {
                const isCurrent = st === currentStatus;
                const isNextStep = nextRule?.next === st;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={isCurrent || updatingStatus}
                    onClick={() => handleRequestStatusChange(st)}
                    className={`px-3.5 py-2 font-mono text-[11px] font-bold uppercase border transition-colors ${
                      isCurrent
                        ? 'bg-black text-white border-black cursor-default'
                        : isNextStep
                          ? 'bg-[#EAE8E1] text-black border-black hover:bg-black hover:text-white cursor-pointer'
                          : 'bg-white text-black border-[#D4D2CA] hover:border-black cursor-pointer'
                    }`}
                  >
                    {isNextStep ? `→ ${st}` : st}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentStatus !== 'CANCELLED' && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleRequestStatusChange('CANCELLED')}
                  className="px-4 py-2 font-mono text-[11px] font-bold uppercase border border-red-700 text-red-700 bg-white hover:bg-red-700 hover:text-white transition-colors cursor-pointer"
                >
                  CANCEL ORDER
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  disabled={updatingStatus || deletingOrder}
                  onClick={() => {
                    setDeleteConfirmInput('');
                    setDeleteError(null);
                    setPendingConfirmDelete(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[11px] font-bold uppercase border-2 border-red-700 bg-red-700 text-white hover:bg-red-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>DELETE ORDER</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Popup Modal (Always for CANCELLED, and whenever status change violates forward flow) */}
      {pendingConfirmStatus && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-black p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={20}
                className={
                  pendingConfirmStatus === 'CANCELLED'
                    ? 'text-red-700 shrink-0 mt-0.5'
                    : 'text-[#9E3E24] shrink-0 mt-0.5'
                }
                aria-hidden="true"
              />
              <div>
                <h4 className="font-mono text-sm font-black uppercase">
                  {pendingConfirmStatus === 'CANCELLED'
                    ? 'CONFIRM ORDER CANCELLATION'
                    : 'CONFIRM STATUS OVERRIDE'}
                </h4>
                <p className="text-xs text-[#333333] mt-2 leading-relaxed">
                  {pendingConfirmStatus === 'CANCELLED' ? (
                    <>
                      Are you sure you want to cancel order{' '}
                      <strong className="font-mono">{order.orderCode}</strong>? A cancellation
                      email will be sent to the customer.
                    </>
                  ) : (
                    <>
                      Changing <strong className="font-mono">{order.orderCode}</strong> from{' '}
                      <strong className="font-mono">{currentStatus}</strong> to{' '}
                      <strong className="font-mono">{pendingConfirmStatus}</strong> skips or
                      reverses the standard order flow. Do you want to proceed?
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setPendingConfirmStatus(null)}
                className="border border-black px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                BACK
              </button>
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => executeStatusUpdate(pendingConfirmStatus)}
                className={`px-5 py-2 font-mono text-xs font-bold uppercase text-white cursor-pointer disabled:opacity-50 ${
                  pendingConfirmStatus === 'CANCELLED'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-black hover:bg-[#222222]'
                }`}
              >
                {updatingStatus
                  ? 'UPDATING...'
                  : pendingConfirmStatus === 'CANCELLED'
                    ? 'YES, CANCEL ORDER'
                    : `CONFIRM ${pendingConfirmStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Warning Popup for Saving Customer Info (always shown whether profile sync is ON or OFF) */}
      {pendingConfirmCustomerSave && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-black p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={20}
                className="text-[#9E3E24] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-2">
                <h4 className="font-mono text-sm font-black uppercase">
                  CONFIRM ORDER DETAILS UPDATE
                </h4>
                <p className="text-xs text-[#333333] leading-relaxed">
                  Saving will modify the customer &amp; shipping details on order{' '}
                  <strong className="font-mono">{order.orderCode}</strong>.
                </p>
                <div
                  className={`border px-3 py-2 font-mono text-[10px] leading-relaxed ${
                    order.userId && updateUserProfile
                      ? 'border-amber-700 bg-amber-50 text-amber-950 font-bold'
                      : 'border-black/25 bg-[#F4F4F4] text-[#333333]'
                  }`}
                >
                  {order.userId && updateUserProfile
                    ? "UPDATE ACTUAL USER PROFILE IS ON: The customer's actual account profile (name, email, phone, default address) will ALSO be updated."
                    : "UPDATE ACTUAL USER PROFILE IS OFF: Only this order will be changed. The customer's actual account profile will NOT be modified."}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              <button
                type="button"
                disabled={savingCustomerInfo}
                onClick={() => setPendingConfirmCustomerSave(false)}
                className="border border-black px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                BACK
              </button>
              <button
                type="button"
                disabled={savingCustomerInfo}
                onClick={executeSaveCustomerInfo}
                className="bg-black text-white px-5 py-2 font-mono text-xs font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-50"
              >
                {savingCustomerInfo ? 'SAVING...' : 'CONFIRM & SAVE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin-Only Manual Mark as PAID Confirmation Alert (YES on Left, OFF on Right + Mandatory Payment Proof Image) */}
      {pendingConfirmMarkPaid && isAdmin && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-black p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={20}
                className="text-[#9E3E24] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <h4 className="font-mono text-sm font-black uppercase">
                  CONFIRM MANUAL PAYMENT (PAID)
                </h4>
                <p className="text-xs text-[#333333] leading-relaxed">
                  Are you sure you want to mark{' '}
                  <strong className="font-mono">{order.orderCode}</strong> ({formatVND(order.totalVnd)})
                  as <strong className="font-mono">PAID</strong>? Any pending QR will be cancelled
                  and a confirmation email will be sent.
                </p>
              </div>
            </div>

            {/* Mandatory Payment Proof Image Upload (1..N images) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-bold uppercase text-[#333333]">
                  PAYMENT PROOF IMAGES ({proofImages.length}) <span className="text-red-700">*</span>
                </p>
                {proofImages.length > 0 && (
                  <span className="font-mono text-[10px] text-emerald-800 uppercase">
                    {proofImages.length} ATTACHED (CAN ADD MORE)
                  </span>
                )}
              </div>

              {proofImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto border border-black/20 bg-[#FAFAFA] p-2">
                  {proofImages.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="relative border border-black/30 bg-white group"
                    >
                      <img
                        src={img.url}
                        alt={`Payment proof ${idx + 1}`}
                        className="w-full h-24 object-cover block"
                      />
                      <span className="absolute bottom-1 left-1 bg-black/75 text-white px-1.5 py-0.5 font-mono text-[9px]">
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={uploadingProof || markingPaid}
                        aria-label={`Remove proof image ${idx + 1}`}
                        onClick={() =>
                          setProofImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 bg-red-700 text-white p-0.5 hover:bg-red-800 cursor-pointer disabled:opacity-50"
                      >
                        <X size={11} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingProof(true);
                }}
                onDragLeave={() => setDraggingProof(false)}
                onDrop={handleProofDrop}
                className={`flex flex-col items-center justify-center gap-1.5 border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
                  draggingProof
                    ? 'border-black bg-[#EAE8E1]'
                    : 'border-black/40 bg-[#FAFAFA] hover:border-black'
                }`}
              >
                <ImagePlus size={18} className="text-[#555555]" aria-hidden="true" />
                <span className="font-mono text-[11px] font-bold uppercase text-black">
                  {uploadingProof
                    ? 'UPLOADING PAYMENT PROOF...'
                    : proofImages.length > 0
                      ? 'PASTE (CTRL+V), DRAG & DROP, OR CLICK TO ADD MORE'
                      : 'PASTE (CTRL+V), DRAG & DROP, OR CLICK TO UPLOAD'}
                </span>
                <span className="font-mono text-[10px] text-[#6E6D68]">
                  Attach 1 or more receipt images (JPG, PNG, WEBP · Multi-select &amp; Ctrl+V)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploadingProof || markingPaid}
                  onChange={(e) => {
                    void handleUploadProofFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              {proofUploadError && (
                <p className="font-mono text-[11px] text-red-700">{proofUploadError}</p>
              )}
            </div>

            {/* YES on LEFT, OFF on RIGHT */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E0E0E0]">
              <button
                type="button"
                disabled={markingPaid || uploadingProof || proofImages.length === 0}
                onClick={executeMarkAsPaid}
                className="bg-black text-white px-5 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {markingPaid
                  ? 'MARKING PAID...'
                  : proofImages.length > 1
                    ? `YES, MARK PAID (${proofImages.length})`
                    : 'YES, MARK PAID'}
              </button>
              <button
                type="button"
                disabled={markingPaid || uploadingProof}
                onClick={() => setPendingConfirmMarkPaid(false)}
                className="border border-black bg-white text-black px-5 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer disabled:opacity-50"
              >
                OFF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HIGH-ALERT Permanent Order Deletion Modal (Admin-Only, requires typing exact Order Code) */}
      {pendingConfirmDelete && isAdmin && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-red-700 shadow-2xl overflow-hidden">
            {/* High-Alert Red Banner Header */}
            <div className="bg-red-700 text-white px-5 py-3.5 flex items-center gap-2.5">
              <AlertTriangle size={20} className="shrink-0" aria-hidden="true" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-red-100">
                  HIGH ALERT // IRREVERSIBLE DATABASE ACTION
                </p>
                <h4 className="font-mono text-sm font-black uppercase tracking-[0.02em]">
                  PERMANENTLY DELETE ORDER
                </h4>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#222222] leading-relaxed">
                You are about to <strong className="text-red-700 uppercase">permanently erase</strong>{' '}
                order <strong className="font-mono">{order.orderCode}</strong> and all of its line
                items from the database. This action <strong>cannot be undone</strong>.
              </p>

              <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 space-y-1 font-mono text-[11px] text-red-950">
                <p>
                  <span className="text-red-700">ORDER:</span> <strong>{order.orderCode}</strong>
                </p>
                <p>
                  <span className="text-red-700">CUSTOMER:</span> {order.recipientName} (
                  {order.recipientPhone})
                </p>
                <p>
                  <span className="text-red-700">TOTAL:</span> {formatVND(order.totalVnd)} ·{' '}
                  {order.status} / {order.paymentStatus || 'PENDING'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="delete-order-confirm-code"
                  className="block font-mono text-[10px] font-bold uppercase text-[#333333]"
                >
                  TYPE <span className="text-red-700">{order.orderCode}</span> TO CONFIRM:
                </label>
                <input
                  id="delete-order-confirm-code"
                  type="text"
                  autoComplete="off"
                  value={deleteConfirmInput}
                  onChange={(e) => {
                    setDeleteConfirmInput(e.target.value);
                    if (deleteError) setDeleteError(null);
                  }}
                  placeholder={order.orderCode}
                  className="w-full border-2 border-red-700/60 focus:border-red-700 bg-[#FAFAFA] px-3 py-2 font-mono text-xs uppercase text-black focus:outline-none"
                />
                {deleteError && (
                  <p className="font-mono text-[11px] text-red-700">{deleteError}</p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E0E0E0]">
                <button
                  type="button"
                  disabled={deletingOrder}
                  onClick={() => setPendingConfirmDelete(false)}
                  className="border border-black bg-white text-black px-4 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer disabled:opacity-50"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  disabled={
                    deletingOrder ||
                    deleteConfirmInput.trim().toUpperCase() !== order.orderCode.toUpperCase()
                  }
                  onClick={executeDeleteOrder}
                  className="inline-flex items-center gap-1.5 bg-red-700 text-white px-5 py-2.5 font-mono text-xs font-bold uppercase hover:bg-red-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>{deletingOrder ? 'DELETING...' : 'DELETE PERMANENTLY'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
