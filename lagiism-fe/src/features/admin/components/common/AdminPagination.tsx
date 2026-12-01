import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AdminPaginationProps {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  pageSizeOptions?: number[];
  itemLabel?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function AdminPagination({
  totalItems,
  currentPage,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  itemLabel = 'ITEMS',
  onPageChange,
  onPageSizeChange,
}: AdminPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const getPageNumbers = (): Array<number | 'ellipsis'> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    const left = Math.max(2, safePage - 1);
    const right = Math.min(totalPages - 1, safePage + 1);
    if (left > 2) pages.push('ellipsis');
    for (let p = left; p <= right; p += 1) {
      pages.push(p);
    }
    if (right < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-black bg-[#FAFAFA] px-3.5 py-2.5 font-mono text-[11px]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="uppercase text-[#555555]">
          SHOWING{' '}
          <strong className="text-black">
            {start}–{end}
          </strong>{' '}
          OF <strong className="text-black">{totalItems}</strong> {itemLabel}
        </span>

        <label className="inline-flex items-center gap-1.5 text-[#555555] uppercase">
          <span>PER PAGE:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Items per page"
            className="border border-black bg-white px-2 py-1 font-mono text-[11px] font-bold text-black cursor-pointer"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 border border-black bg-white px-2.5 py-1 text-[10px] font-bold uppercase hover:bg-black hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-black disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft size={12} aria-hidden="true" />
          <span>PREV</span>
        </button>

        {getPageNumbers().map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="px-2 py-1 text-[#555555] select-none"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === safePage ? 'page' : undefined}
              className={`min-w-[28px] border px-2 py-1 text-[10px] font-bold cursor-pointer transition-colors ${
                entry === safePage
                  ? 'border-black bg-black text-white'
                  : 'border-black/40 bg-white text-black hover:border-black hover:bg-[#F4F4F4]'
              }`}
            >
              {entry}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="inline-flex items-center gap-1 border border-black bg-white px-2.5 py-1 text-[10px] font-bold uppercase hover:bg-black hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-black disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <span>NEXT</span>
          <ChevronRight size={12} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
