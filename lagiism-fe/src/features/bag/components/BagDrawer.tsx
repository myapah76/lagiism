import React from 'react';
import { Clock, Minus, Plus, X } from 'lucide-react';
import { BagItem } from '../../../types/store';
import { computeDeliveryEstimate } from '../../../utils/deliveryEstimate';
import { calculateBagSubtotal, formatVND } from '../../../utils/storeLogic';

interface BagDrawerProps {
  isOpen: boolean;
  items: BagItem[];
  settings?: Record<string, string> | null;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearBag: () => void;
  onProceedToCheckout: () => void;
}

export const BagDrawer: React.FC<BagDrawerProps> = ({
  isOpen,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}) => {
  if (!isOpen) return null;

  const subtotal = calculateBagSubtotal(items);
  const deliveryEstimate = computeDeliveryEstimate(items, settings);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      {/* Solid 85% Black Scrim — Zero Backdrop Blur */}
      <div
        className="fixed inset-0 bg-black/85"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sharp 1px Bordered Slide-Over Drawer */}
      <aside className="relative z-10 w-full max-w-md bg-white border-l border-black h-full flex flex-col justify-between">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-black flex items-center justify-between bg-white">
          <h2 className="font-mono text-xs font-normal uppercase tracking-[0.06em] text-black">
            SHOPPING BAG ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-1.5 border border-black text-black hover:bg-black hover:text-white cursor-pointer transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="py-16 text-center border border-[#E0E0E0] bg-[#F4F4F4]">
              <p className="font-mono text-xs uppercase text-[#555555]">
                YOUR SHOPPING BAG IS EMPTY
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 bg-black text-white px-5 py-2.5 font-mono text-[11px] font-normal uppercase cursor-pointer"
              >
                EXPLORE DROP 01
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E0E0E0] border-b border-[#E0E0E0]">
              {items.map((item) => (
                <li key={item.key} className="py-4 flex gap-3.5">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-24 object-cover bg-[#F4F4F4] border border-[#E0E0E0] shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs font-normal uppercase tracking-[0.02em] text-black leading-tight">
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Remove ${item.name} size ${item.size}`}
                          className="font-mono text-[10px] uppercase text-[#555555] hover:text-black underline shrink-0 cursor-pointer"
                        >
                          REMOVE
                        </button>
                      </div>
                      <div className="font-mono text-[10px] uppercase text-[#555555] mt-1 flex items-center gap-1.5 flex-wrap">
                        <span>
                          SIZE: {item.size} // {item.colorName}
                          {item.setTag ? ` // ${item.setTag}` : ''}
                        </span>
                        {item.preOrder && (
                          <span className="bg-[#9E3E24] text-white px-1.5 py-0.5 text-[9px]">
                            PRE-ORDER
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-black">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name}`}
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F4F4F4] cursor-pointer"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="font-mono-tabular text-xs font-normal px-2.5">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.name}`}
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F4F4F4] cursor-pointer"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <span className="font-mono-tabular text-xs font-normal text-black">
                        {formatVND(item.priceVnd * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="border-t border-black p-5 bg-white space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#555555]">
                SUBTOTAL (VND)
              </span>
              <span
                data-testid="bag-subtotal"
                className="font-mono-tabular text-lg font-normal text-black"
              >
                {formatVND(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
              <span className="inline-flex items-center gap-1 text-[#555555]">
                <Clock size={11} aria-hidden="true" />
                <span>EST. DELIVERY</span>
              </span>
              <span className={deliveryEstimate.hasPreOrder ? 'text-[#9E3E24]' : 'text-[#111111]'}>
                {deliveryEstimate.labelEn}
              </span>
            </div>
            <p className="font-mono text-[10px] uppercase text-[#555555]">
              SHIPPING CALCULATED AT CHECKOUT
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full bg-black text-white border border-black py-3.5 font-mono text-xs font-normal uppercase tracking-[0.08em] hover:bg-white hover:text-black transition-colors cursor-pointer"
            >
              PROCEED TO CHECKOUT
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
