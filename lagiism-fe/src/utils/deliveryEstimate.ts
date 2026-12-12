export interface DeliveryTimeSettings {
  standardMinDays: number;
  standardMaxDays: number;
  preOrderExtraDays: number;
}

export interface DeliveryEstimateResult {
  minDays: number;
  maxDays: number;
  hasPreOrder: boolean;
  extraDays: number;
  labelVi: string;
  labelEn: string;
}

function parsePositiveInt(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const parsed = Number.parseInt(val.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseDeliveryTimeSettings(
  settings?: Record<string, string> | null
): DeliveryTimeSettings {
  const min = parsePositiveInt(settings?.delivery_standard_min_days, 2);
  const max = Math.max(min, parsePositiveInt(settings?.delivery_standard_max_days, 4));
  const extra = parsePositiveInt(settings?.delivery_preorder_extra_days, 7);
  return {
    standardMinDays: min,
    standardMaxDays: max,
    preOrderExtraDays: extra,
  };
}

export function computeDeliveryEstimate(
  items: Array<{ preOrder?: boolean; preOrderDays?: number | null }>,
  settings?: Record<string, string> | null
): DeliveryEstimateResult {
  const cfg = parseDeliveryTimeSettings(settings);
  let hasPreOrder = false;
  let maxExtra = 0;

  for (const item of items) {
    if (item.preOrder) {
      hasPreOrder = true;
      const itemExtra =
        item.preOrderDays && item.preOrderDays > 0 ? item.preOrderDays : cfg.preOrderExtraDays;
      maxExtra = Math.max(maxExtra, itemExtra);
    }
  }

  const minDays = cfg.standardMinDays + (hasPreOrder ? maxExtra : 0);
  const maxDays = cfg.standardMaxDays + (hasPreOrder ? maxExtra : 0);

  if (hasPreOrder) {
    return {
      minDays,
      maxDays,
      hasPreOrder: true,
      extraDays: maxExtra,
      labelVi: `${minDays}–${maxDays} ngày (bao gồm Pre-Order +${maxExtra} ngày)`,
      labelEn: `${minDays}–${maxDays} days (includes Pre-Order +${maxExtra}d)`,
    };
  }

  return {
    minDays,
    maxDays,
    hasPreOrder: false,
    extraDays: 0,
    labelVi: `${minDays}–${maxDays} ngày làm việc`,
    labelEn: `${minDays}–${maxDays} business days`,
  };
}
