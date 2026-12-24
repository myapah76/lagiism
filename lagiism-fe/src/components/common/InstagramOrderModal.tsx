import { Check, Copy, ExternalLink, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { copyTextToClipboard } from '../../utils/instagramOrder';

export interface InstagramOrderModalState {
  message: string;
  igUrl: string;
  copied: boolean;
}

interface InstagramOrderModalProps {
  state: InstagramOrderModalState | null;
  onClose: () => void;
}

export const InstagramOrderModal: React.FC<InstagramOrderModalProps> = ({
  state,
  onClose,
}) => {
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  useEffect(() => {
    if (!state) return;
    setCopiedJustNow(state.copied);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state, onClose]);

  if (!state) return null;

  const handleCopyAgain = async () => {
    const ok = await copyTextToClipboard(state.message);
    if (ok) setCopiedJustNow(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ig-order-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white text-black border border-black p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 bg-black text-white flex items-center justify-center shrink-0">
              <Check size={12} aria-hidden="true" />
            </span>
            <h3
              id="ig-order-modal-title"
              className="font-mono text-xs font-normal uppercase tracking-[0.06em] text-black"
            >
              {copiedJustNow
                ? 'ĐÃ LƯU THÔNG TIN SẢN PHẨM VÀO CLIPBOARD'
                : 'THÔNG TIN ĐẶT HÀNG QUA INSTAGRAM'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông báo"
            className="p-1 text-[#555555] hover:text-black cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <p className="font-mono text-[11px] font-normal text-[#555555] leading-relaxed">
          Thông tin sản phẩm bên dưới đã được sao chép sẵn. Nhấn nút mở Instagram để chuyển sang{' '}
          <span className="text-black">tab mới</span> và dán (Paste) vào khung tin nhắn — trang
          hiện tại vẫn được giữ nguyên.
        </p>

        <pre className="whitespace-pre-wrap break-words border border-[#E0E0E0] bg-[#F7F6F3] p-3.5 font-mono text-[11px] font-normal text-[#111111] leading-relaxed select-all">
          {state.message}
        </pre>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <a
            href={state.igUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onClose()}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-black text-white px-4 py-3 font-mono text-[11px] font-normal uppercase tracking-[0.08em] hover:bg-[#222222] transition-colors"
          >
            <span>MỞ INSTAGRAM (TAB MỚI)</span>
            <ExternalLink size={13} aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={handleCopyAgain}
            className="inline-flex items-center justify-center gap-1.5 border border-black bg-white text-black px-3.5 py-3 font-mono text-[11px] font-normal uppercase tracking-[0.06em] hover:bg-[#F4F4F4] transition-colors cursor-pointer"
          >
            <Copy size={13} aria-hidden="true" />
            <span>{copiedJustNow ? 'ĐÃ COPY' : 'COPY LẠI'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
