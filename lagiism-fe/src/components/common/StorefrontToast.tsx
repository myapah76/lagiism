import React from 'react';
import { Check } from 'lucide-react';

export interface StorefrontToastState {
  id: number;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  visible: boolean;
}

interface StorefrontToastProps {
  toast: StorefrontToastState | null;
}

export const StorefrontToast: React.FC<StorefrontToastProps> = ({ toast }) => {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-50 w-[calc(100%-2rem)] sm:w-auto sm:min-w-[300px] sm:max-w-[380px] bg-[#111111] text-[#F4F3EF] px-4 py-3 border-0 rounded-none shadow-lg transition-all duration-300 ease-out ${
        toast.visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-2 pointer-events-none'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Check size={14} aria-hidden="true" className="shrink-0 mt-0.5 text-[#F4F3EF]" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-mono text-[11px] font-normal uppercase tracking-[0.06em] text-[#F4F3EF] leading-snug">
              {toast.title}
            </p>
            {toast.subtitle && (
              <p className="font-mono text-[10px] font-normal text-[#EAE8E1]/80 leading-snug truncate">
                {toast.subtitle}
              </p>
            )}
          </div>
        </div>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={toast.onAction}
            className="shrink-0 font-mono text-[10px] font-normal uppercase tracking-[0.08em] text-[#F4F3EF] underline underline-offset-4 hover:text-[#EAE8E1] cursor-pointer bg-transparent border-0 p-0 mt-0.5"
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
};
