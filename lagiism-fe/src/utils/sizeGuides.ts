export const SIZE_GUIDES_SETTING_KEY = 'size_guides_json';

export interface SizeGuideChart {
  categoryCode: string;
  title: string;
  columns: string[];
  rows: string[][];
  note?: string;
}

export function parseSizeGuides(settings?: Record<string, string> | null): SizeGuideChart[] {
  const raw = settings?.[SIZE_GUIDES_SETTING_KEY];
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SizeGuideChart =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.categoryCode === 'string' &&
          Array.isArray(item.columns) &&
          Array.isArray(item.rows)
      )
      .map((item) => ({
        categoryCode: item.categoryCode.trim().toUpperCase(),
        title: typeof item.title === 'string' ? item.title.trim() : '',
        columns: item.columns.map((c: unknown) => String(c ?? '').trim()).filter(Boolean),
        rows: item.rows
          .filter((r: unknown): r is unknown[] => Array.isArray(r))
          .map((r) => r.map((cell) => String(cell ?? '').trim())),
        note: typeof item.note === 'string' ? item.note.trim() : '',
      }))
      .filter((item) => item.categoryCode.length > 0 && item.columns.length > 0);
  } catch {
    return [];
  }
}

export function serializeSizeGuides(guides: SizeGuideChart[]): string {
  const cleaned = guides
    .map((g) => {
      const columns = g.columns.map((c) => c.trim()).filter(Boolean);
      return {
        categoryCode: g.categoryCode.trim().toUpperCase(),
        title: g.title.trim(),
        columns,
        rows: g.rows
          .map((row) => columns.map((_, idx) => (row[idx] ?? '').trim()))
          .filter((row) => row.some((cell) => cell.length > 0)),
        note: (g.note || '').trim(),
      };
    })
    .filter((g) => g.categoryCode.length > 0 && g.columns.length > 0);

  return JSON.stringify(cleaned);
}

export function findSizeGuideForCategory(
  guides: SizeGuideChart[],
  categoryCode?: string | null
): SizeGuideChart | null {
  if (!categoryCode || guides.length === 0) return null;
  const target = categoryCode.trim().toUpperCase();
  return guides.find((g) => g.categoryCode.trim().toUpperCase() === target) ?? null;
}
