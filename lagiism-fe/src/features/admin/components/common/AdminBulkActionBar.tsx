import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export type BulkActionTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

export interface BulkButtonAction {
  kind?: 'button';
  id: string;
  label: string;
  tone?: BulkActionTone;
  confirmTitle?: string;
  confirmMessage?: string;
  requireTypedConfirm?: string;
  onExecute: () => Promise<void> | void;
}

export interface BulkSelectAction {
  kind: 'select';
  id: string;
  placeholder: string;
  applyLabel?: string;
  options: Array<{ value: string; label: string }>;
  onExecute: (selectedValue: string) => Promise<void> | void;
}

export type BulkActionItem = BulkButtonAction | BulkSelectAction;

interface AdminBulkActionBarProps {
  selectedCount: number;
  itemLabel: string;
  actions: BulkActionItem[];
  onClear: () => void;
  busy?: boolean;
  busyLabel?: string;
}

const TONE_CLASS: Record<BulkActionTone, string> = {
  default: 'border-black bg-white text-black hover:bg-black hover:text-white',
  primary: 'border-black bg-black text-white hover:bg-[#222222]',
  success: 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800',
  warning: 'border-amber-700 bg-amber-600 text-white hover:bg-amber-700',
  danger: 'border-red-700 bg-red-700 text-white hover:bg-red-800',
};

export function AdminBulkActionBar({
  selectedCount,
  itemLabel,
  actions,
  onClear,
  busy = false,
  busyLabel,
}: AdminBulkActionBarProps) {
  const [selectValues, setSelectValues] = useState<Record<string, string>>({});
  const [pendingConfirm, setPendingConfirm] = useState<BulkButtonAction | null>(null);
  const [typedConfirm, setTypedConfirm] = useState('');

  useEffect(() => {
    if (selectedCount === 0) {
      setPendingConfirm(null);
      setTypedConfirm('');
      setSelectValues({});
    }
  }, [selectedCount]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        setPendingConfirm(null);
        setTypedConfirm('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, busy]);

  if (selectedCount === 0) return null;

  const handleButtonClick = async (action: BulkButtonAction) => {
    if (busy) return;
    if (action.confirmTitle || action.confirmMessage || action.requireTypedConfirm) {
      setPendingConfirm(action);
      setTypedConfirm('');
      return;
    }
    await action.onExecute();
  };

  const handleConfirmExecute = async () => {
    if (!pendingConfirm || busy) return;
    if (
      pendingConfirm.requireTypedConfirm &&
      typedConfirm.trim().toUpperCase() !== pendingConfirm.requireTypedConfirm.toUpperCase()
    ) {
      return;
    }
    const target = pendingConfirm;
    setPendingConfirm(null);
    setTypedConfirm('');
    await target.onExecute();
  };

  return (
    <>
      <div
        role="region"
        aria-label="Bulk actions"
        className="mb-3 border-2 border-black bg-[#FAF9F6] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <span className="bg-black text-white px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.04em]">
            {selectedCount} {itemLabel} SELECTED
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={onClear}
            className="inline-flex items-center gap-1 border border-black/40 bg-white px-2 py-1 font-mono text-[10px] font-bold uppercase text-black hover:border-black hover:bg-[#F4F4F4] cursor-pointer disabled:opacity-40"
          >
            <X size={11} aria-hidden="true" />
            CLEAR
          </button>
          {busy && (
            <span className="font-mono text-[11px] font-bold uppercase text-[#555555]">
              {busyLabel || 'PROCESSING...'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actions.length === 0 ? (
            <span className="font-mono text-[11px] uppercase text-[#555555]">
              NO COMMON ACTIONS AVAILABLE FOR THIS SELECTION
            </span>
          ) : (
            actions.map((action) => {
              if (action.kind === 'select') {
                const value = selectValues[action.id] ?? '';
                return (
                  <div key={action.id} className="inline-flex items-center gap-1">
                    <select
                      value={value}
                      disabled={busy}
                      onChange={(e) =>
                        setSelectValues((prev) => ({
                          ...prev,
                          [action.id]: e.target.value,
                        }))
                      }
                      aria-label={action.placeholder}
                      className="border border-black bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase text-black cursor-pointer disabled:opacity-40"
                    >
                      <option value="">{action.placeholder}</option>
                      {action.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !value}
                      onClick={async () => {
                        if (!value) return;
                        const chosen = value;
                        setSelectValues((prev) => ({ ...prev, [action.id]: '' }));
                        await action.onExecute(chosen);
                      }}
                      className="border border-black bg-black text-white px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-[#222222] cursor-pointer disabled:opacity-40"
                    >
                      {action.applyLabel || 'APPLY'}
                    </button>
                  </div>
                );
              }

              const tone = action.tone || 'default';
              return (
                <button
                  key={action.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleButtonClick(action)}
                  className={`border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors cursor-pointer disabled:opacity-40 ${TONE_CLASS[tone]}`}
                >
                  {action.label}
                </button>
              );
            })
          )}
        </div>
      </div>

      {pendingConfirm && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white text-black border-2 border-black p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle
                size={20}
                className={
                  pendingConfirm.tone === 'danger'
                    ? 'text-red-700 shrink-0 mt-0.5'
                    : 'text-amber-700 shrink-0 mt-0.5'
                }
                aria-hidden="true"
              />
              <div className="space-y-2 flex-1">
                <h4 className="font-mono text-sm font-black uppercase">
                  {pendingConfirm.confirmTitle || pendingConfirm.label}
                </h4>
                {pendingConfirm.confirmMessage && (
                  <p className="text-xs text-[#333333] leading-relaxed">
                    {pendingConfirm.confirmMessage}
                  </p>
                )}
                {pendingConfirm.requireTypedConfirm && (
                  <div className="pt-1">
                    <label className="block font-mono text-[10px] font-bold uppercase text-red-700 mb-1">
                      TYPE &ldquo;{pendingConfirm.requireTypedConfirm}&rdquo; TO CONFIRM
                    </label>
                    <input
                      type="text"
                      value={typedConfirm}
                      onChange={(e) => setTypedConfirm(e.target.value)}
                      placeholder={pendingConfirm.requireTypedConfirm}
                      autoFocus
                      className="w-full border border-red-700 px-2.5 py-2 font-mono text-xs uppercase text-black"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E0E0E0]">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPendingConfirm(null);
                  setTypedConfirm('');
                }}
                className="border border-black px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  (Boolean(pendingConfirm.requireTypedConfirm) &&
                    typedConfirm.trim().toUpperCase() !==
                      pendingConfirm.requireTypedConfirm?.toUpperCase())
                }
                onClick={handleConfirmExecute}
                className={`px-5 py-2 font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-40 ${
                  pendingConfirm.tone === 'danger'
                    ? 'bg-red-700 text-white hover:bg-red-800'
                    : 'bg-black text-white hover:bg-[#222222]'
                }`}
              >
                {busy ? 'PROCESSING...' : 'CONFIRM'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
