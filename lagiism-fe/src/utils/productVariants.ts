/**
 * Shared utility for grouping multi-color product variants into a single product family.
 *
 * Products belong to the same family if they share either:
 *   1. The same base SKU (stripping a trailing colorway suffix like `-C2`, `-C3`), OR
 *   2. The same normalized product name (case-insensitive).
 *
 * This keeps `LG-TEE-01` and `LG-TEE-01-C2` combined into one row in Admin and one
 * card on the Storefront, even if each colorway has its own name, description, or images.
 */

export interface ProductFamily<T> {
  key: string;
  primary: T;
  variants: T[];
}

export function getBaseSku(sku?: string | null): string {
  return (sku || '')
    .trim()
    .toUpperCase()
    .replace(/-C\d+$/i, '');
}

function normalizeName(name?: string | null): string {
  return (name || '').trim().toLowerCase();
}

function hasColorSuffix(sku?: string | null): boolean {
  return /-C\d+$/i.test((sku || '').trim());
}

/**
 * Group an array of products into product families while preserving their original display order.
 * Within each family, the base colorway (without `-C2`/`-C3` suffix) is placed first as `primary`.
 */
export function groupProductsByFamily<T>(
  items: T[],
  getSku: (item: T) => string | undefined,
  getName: (item: T) => string | undefined
): ProductFamily<T>[] {
  const groups: Array<{
    key: string;
    baseSkus: Set<string>;
    names: Set<string>;
    variants: T[];
  }> = [];

  for (const item of items) {
    const baseSku = getBaseSku(getSku(item));
    const normName = normalizeName(getName(item));

    const existing = groups.find(
      (g) =>
        (baseSku !== '' && g.baseSkus.has(baseSku)) ||
        (normName !== '' && g.names.has(normName))
    );

    if (existing) {
      existing.variants.push(item);
      if (baseSku) existing.baseSkus.add(baseSku);
      if (normName) existing.names.add(normName);
    } else {
      const baseSkus = new Set<string>();
      const names = new Set<string>();
      if (baseSku) baseSkus.add(baseSku);
      if (normName) names.add(normName);
      groups.push({
        key: baseSku || normName || `item-${groups.length}`,
        baseSkus,
        names,
        variants: [item],
      });
    }
  }

  return groups.map((g) => {
    const sorted = [...g.variants].sort((a, b) => {
      const aHasSuffix = hasColorSuffix(getSku(a)) ? 1 : 0;
      const bHasSuffix = hasColorSuffix(getSku(b)) ? 1 : 0;
      return aHasSuffix - bHasSuffix;
    });
    return {
      key: g.key,
      primary: sorted[0],
      variants: sorted,
    };
  });
}

/**
 * Return all colorway variants in the same product family as `target`.
 */
export function getSiblingVariants<T>(
  target: { sku?: string | null; name?: string | null },
  allItems: T[],
  getSku: (item: T) => string | undefined,
  getName: (item: T) => string | undefined
): T[] {
  const targetBaseSku = getBaseSku(target.sku);
  const targetName = normalizeName(target.name);
  if (!targetBaseSku && !targetName) return [];

  const families = groupProductsByFamily(allItems, getSku, getName);
  const match = families.find((family) =>
    family.variants.some((item) => {
      const itemBaseSku = getBaseSku(getSku(item));
      const itemName = normalizeName(getName(item));
      return (
        (targetBaseSku !== '' && itemBaseSku === targetBaseSku) ||
        (targetName !== '' && itemName === targetName)
      );
    })
  );
  return match ? match.variants : [];
}
