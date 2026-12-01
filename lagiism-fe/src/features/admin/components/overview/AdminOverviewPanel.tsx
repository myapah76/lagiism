import { ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AccountDto,
  DatabaseStatusDto,
  OrderDto,
  ProductDto,
  VisitSummaryDto,
} from '../../../../types/api';
import { getOrderStatusBadgeClass, getOrderStatusCardClass } from '../../../../utils/orderStatus';
import { getPlatformColorTheme } from '../../../../utils/platformColors';
import { formatVND } from '../../../../utils/storeLogic';

interface AdminOverviewPanelProps {
  orders: OrderDto[];
  products: ProductDto[];
  accounts: AccountDto[];
  platforms: string[];
  dbStatus: DatabaseStatusDto | null;
  visitSummary: VisitSummaryDto | null;
  onNavigateOrders: () => void;
  onNavigatePlatforms: () => void;
}

type TimeRange = 'WEEK' | 'MONTH' | 'YEAR' | 'ALL';

const STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'] as const;
const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function formatCompactVnd(vnd: number): string {
  if (vnd >= 1_000_000) return `${(vnd / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (vnd >= 1_000) return `${Math.round(vnd / 1_000)}K`;
  return String(vnd);
}

export function AdminOverviewPanel({
  orders,
  products,
  accounts,
  platforms: configuredPlatforms,
  dbStatus,
  visitSummary,
  onNavigateOrders,
  onNavigatePlatforms,
}: AdminOverviewPanelProps) {
  const now = new Date();
  const [range, setRange] = useState<TimeRange>('MONTH');
  const [chartMetric, setChartMetric] = useState<'ORDERS' | 'REVENUE'>('ORDERS');
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth()); // 0..11

  const availableYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear()]);
    orders.forEach((o) => {
      const y = new Date(o.createdAt).getFullYear();
      if (!Number.isNaN(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (range === 'ALL') return orders;
    if (range === 'WEEK') {
      const cutoff = new Date();
      cutoff.setHours(0, 0, 0, 0);
      cutoff.setDate(cutoff.getDate() - 6);
      return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff.getTime());
    }
    if (range === 'MONTH') {
      return orders.filter((o) => {
        const d = new Date(o.createdAt);
        return d.getFullYear() === selectedYear && d.getMonth() === selectedMonth;
      });
    }
    // YEAR
    return orders.filter((o) => new Date(o.createdAt).getFullYear() === selectedYear);
  }, [orders, range, selectedYear, selectedMonth]);

  const rangeLabel = useMemo(() => {
    if (range === 'WEEK') return 'LAST 7 DAYS';
    if (range === 'MONTH') return `${MONTH_LABELS[selectedMonth]} ${selectedYear}`;
    if (range === 'YEAR') return `${selectedYear}`;
    return 'ALL TIME';
  }, [range, selectedMonth, selectedYear]);

  const metrics = useMemo(() => {
    const deliveredOrders = filteredOrders.filter(
      (o) => o.status.toUpperCase() === 'DELIVERED'
    );
    const onHoldOrders = filteredOrders.filter((o) => {
      const st = o.status.toUpperCase();
      return st === 'PENDING' || st === 'CONFIRMED' || st === 'SHIPPING';
    });

    // Only DELIVERED orders count as realized revenue; PENDING/CONFIRMED/SHIPPING are ON HOLD
    const totalRevenue = deliveredOrders.reduce((sum, o) => sum + o.totalVnd, 0);
    const onHoldRevenue = onHoldOrders.reduce((sum, o) => sum + o.totalVnd, 0);
    const avgOrderValue =
      deliveredOrders.length > 0 ? Math.round(totalRevenue / deliveredOrders.length) : 0;

    // Platform breakdown (defaults to configured platforms: WEBSITE & INSTAGRAM + any custom)
    const platformMap = new Map<string, { count: number; revenue: number; onHold: number }>();
    configuredPlatforms.forEach((p) => platformMap.set(p, { count: 0, revenue: 0, onHold: 0 }));

    filteredOrders.forEach((o) => {
      const key = (o.orderSource || 'WEBSITE').toUpperCase();
      const prev = platformMap.get(key) || { count: 0, revenue: 0, onHold: 0 };
      const st = o.status.toUpperCase();
      const isDelivered = st === 'DELIVERED';
      const isOnHold = st === 'PENDING' || st === 'CONFIRMED' || st === 'SHIPPING';
      platformMap.set(key, {
        count: prev.count + 1,
        revenue: prev.revenue + (isDelivered ? o.totalVnd : 0),
        onHold: prev.onHold + (isOnHold ? o.totalVnd : 0),
      });
    });

    const platforms = Array.from(platformMap.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.count - a.count || b.revenue - a.revenue);

    // Status breakdown
    const statusMap = new Map<string, { count: number; revenue: number }>();
    STATUSES.forEach((s) => statusMap.set(s, { count: 0, revenue: 0 }));
    filteredOrders.forEach((o) => {
      const key = o.status.toUpperCase();
      const prev = statusMap.get(key) || { count: 0, revenue: 0 };
      statusMap.set(key, {
        count: prev.count + 1,
        revenue: prev.revenue + o.totalVnd,
      });
    });
    const statuses = STATUSES.map((s) => ({
      name: s,
      ...(statusMap.get(s) || { count: 0, revenue: 0 }),
    }));

    // Adaptive timeline buckets based on WEEK / MONTH / YEAR / ALL
    type TimelineBucket = {
      key: string;
      label: string;
      total: number;
      revenue: number;
      byPlatform: Record<string, number>;
    };
    const bucketMap = new Map<string, TimelineBucket>();

    if (range === 'WEEK') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = toLocalDateKey(d);
        const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
        bucketMap.set(key, { key, label, total: 0, revenue: 0, byPlatform: {} });
      }
      filteredOrders.forEach((o) => {
        const bucket = bucketMap.get(toLocalDateKey(new Date(o.createdAt)));
        if (!bucket) return;
        const src = (o.orderSource || 'WEBSITE').toUpperCase();
        bucket.total += 1;
        if (o.status.toUpperCase() === 'DELIVERED') bucket.revenue += o.totalVnd;
        bucket.byPlatform[src] = (bucket.byPlatform[src] || 0) + 1;
      });
    } else if (range === 'MONTH') {
      const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
      const weekRanges = [
        { key: 'W1', label: 'W1 (1–7)' },
        { key: 'W2', label: 'W2 (8–14)' },
        { key: 'W3', label: 'W3 (15–21)' },
        { key: 'W4', label: 'W4 (22–28)' },
        ...(daysInMonth > 28 ? [{ key: 'W5', label: `W5 (29–${daysInMonth})` }] : []),
      ];
      weekRanges.forEach((w) =>
        bucketMap.set(w.key, { key: w.key, label: w.label, total: 0, revenue: 0, byPlatform: {} })
      );
      filteredOrders.forEach((o) => {
        const day = new Date(o.createdAt).getDate();
        const wIdx = Math.min(5, Math.floor((day - 1) / 7) + 1);
        const bucket = bucketMap.get(`W${wIdx}`);
        if (!bucket) return;
        const src = (o.orderSource || 'WEBSITE').toUpperCase();
        bucket.total += 1;
        if (o.status.toUpperCase() === 'DELIVERED') bucket.revenue += o.totalVnd;
        bucket.byPlatform[src] = (bucket.byPlatform[src] || 0) + 1;
      });
    } else if (range === 'YEAR') {
      MONTH_LABELS.forEach((mLabel, mIdx) => {
        const key = toMonthKey(selectedYear, mIdx);
        bucketMap.set(key, { key, label: mLabel, total: 0, revenue: 0, byPlatform: {} });
      });
      filteredOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const bucket = bucketMap.get(toMonthKey(d.getFullYear(), d.getMonth()));
        if (!bucket) return;
        const src = (o.orderSource || 'WEBSITE').toUpperCase();
        bucket.total += 1;
        if (o.status.toUpperCase() === 'DELIVERED') bucket.revenue += o.totalVnd;
        bucket.byPlatform[src] = (bucket.byPlatform[src] || 0) + 1;
      });
    } else {
      // ALL TIME: last 12 months rolling
      const base = new Date();
      base.setDate(1);
      for (let i = 11; i >= 0; i--) {
        const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
        const key = toMonthKey(d.getFullYear(), d.getMonth());
        const label = `${MONTH_LABELS[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`;
        bucketMap.set(key, { key, label, total: 0, revenue: 0, byPlatform: {} });
      }
      filteredOrders.forEach((o) => {
        const d = new Date(o.createdAt);
        const bucket = bucketMap.get(toMonthKey(d.getFullYear(), d.getMonth()));
        if (!bucket) return;
        const src = (o.orderSource || 'WEBSITE').toUpperCase();
        bucket.total += 1;
        if (o.status.toUpperCase() === 'DELIVERED') bucket.revenue += o.totalVnd;
        bucket.byPlatform[src] = (bucket.byPlatform[src] || 0) + 1;
      });
    }

    const timeline = Array.from(bucketMap.values());
    const maxBucketOrders = Math.max(1, ...timeline.map((t) => t.total));
    const maxBucketRevenue = Math.max(1, ...timeline.map((t) => t.revenue));

    return {
      totalRevenue,
      onHoldRevenue,
      avgOrderValue,
      deliveredCount: deliveredOrders.length,
      onHoldCount: onHoldOrders.length,
      platforms,
      statuses,
      timeline,
      maxBucketOrders,
      maxBucketRevenue,
    };
  }, [filteredOrders, range, selectedYear, selectedMonth, configuredPlatforms]);

  return (
    <div className="space-y-6">
      {/* Header + Time Range Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-black pb-3">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[-0.03em]">
            SYSTEM OVERVIEW
          </h2>
          <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#555555] mt-1">
            REVENUE, ORDER TIMELINE BY PLATFORM &amp; STOREFRONT METRICS · DB:{' '}
            {dbStatus?.databaseProduct || 'CONNECTING...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {range === 'MONTH' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              aria-label="Select month"
              className="border border-black bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer"
            >
              {MONTH_LABELS.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
          )}

          {(range === 'MONTH' || range === 'YEAR') && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="Select year"
              className="border border-black bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex border border-black">
            {(['WEEK', 'MONTH', 'YEAR', 'ALL'] as TimeRange[]).map((r, idx) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                  idx > 0 ? 'border-l border-black' : ''
                } ${range === r ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#F4F4F4]'}`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-black bg-[#0E0E0E] text-[#F4F3EF] p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#EAE8E1]/75">
            REVENUE · DELIVERED ({rangeLabel})
          </p>
          <p className="font-mono-tabular text-2xl xl:text-3xl font-black mt-2">
            {formatVND(metrics.totalRevenue)}
          </p>
          <p className="font-mono text-[10px] uppercase text-amber-300 mt-2">
            ON HOLD ({metrics.onHoldCount}): {formatVND(metrics.onHoldRevenue)}
          </p>
        </div>

        <div className="border border-black p-5 bg-white">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
            ORDERS ({rangeLabel})
          </p>
          <p className="font-mono-tabular text-3xl font-black mt-2">{filteredOrders.length}</p>
          <p className="font-mono text-[10px] uppercase text-[#555555] mt-2">
            AVG: {formatVND(metrics.avgOrderValue)} / ORDER
          </p>
        </div>

        <div className="border border-black p-5 bg-white">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
            SITE VISITORS
          </p>
          <p className="font-mono-tabular text-3xl font-black mt-2">
            {visitSummary ? visitSummary.uniqueVisitors : '—'}
          </p>
          <p className="font-mono text-[10px] uppercase text-[#555555] mt-2">
            {visitSummary
              ? `${visitSummary.todayUniqueVisitors} TODAY · ${visitSummary.totalVisits} VISITS`
              : 'LOADING...'}
          </p>
        </div>

        <div className="border border-black p-5 bg-white">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
            CATALOG &amp; MEMBERS
          </p>
          <p className="font-mono-tabular text-3xl font-black mt-2">
            {products.length}{' '}
            <span className="text-sm font-mono font-normal text-[#555555]">ITEMS</span>
          </p>
          <p className="font-mono text-[10px] uppercase text-[#555555] mt-2">
            {accounts.length} REGISTERED USERS
          </p>
        </div>
      </div>

      {/* Order Timeline + Platform Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Adaptive Order & Revenue Timeline Chart (Week / Month / Year) */}
        <div className="lg:col-span-7 border border-black bg-white p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E0E0E0]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
                TIMELINE CHART // {rangeLabel}
              </p>
              <h3 className="text-base font-black uppercase tracking-[-0.02em] mt-0.5">
                {range === 'WEEK'
                  ? `DAILY ${chartMetric}`
                  : range === 'MONTH'
                    ? `WEEKLY ${chartMetric}`
                    : `MONTHLY ${chartMetric}`}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Metric Switch: ORDERS / REVENUE */}
              <div className="inline-flex border border-black">
                {(['ORDERS', 'REVENUE'] as const).map((m, idx) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setChartMetric(m)}
                    className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      idx > 0 ? 'border-l border-black' : ''
                    } ${chartMetric === m ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#F4F4F4]'}`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Chart Period Quick Switch: WEEK / MONTH / YEAR */}
              <div className="inline-flex border border-[#D4D2CA]">
                {(['WEEK', 'MONTH', 'YEAR'] as const).map((r, idx) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`px-2 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      idx > 0 ? 'border-l border-[#D4D2CA]' : ''
                    } ${range === r ? 'bg-[#EAE8E1] text-black' : 'bg-white text-[#555555] hover:text-black'}`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Legend (brand logo colors for every active platform) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase text-[#555555]">
            <div className="flex flex-wrap items-center gap-3">
              {metrics.platforms.map((p) => {
                const theme = getPlatformColorTheme(p.name);
                return (
                  <span key={p.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 inline-block border border-black/20"
                      style={{ background: theme.barBackground }}
                    />
                    {p.name}
                  </span>
                );
              })}
            </div>
            <span>
              PEAK:{' '}
              {chartMetric === 'ORDERS'
                ? `${metrics.maxBucketOrders} ORDERS`
                : formatVND(metrics.maxBucketRevenue)}
            </span>
          </div>

          {/* Chart Body with Y-Axis Gridlines */}
          <div className="relative mt-4 h-52 flex items-end gap-2 pt-5">
            {/* Reference Gridlines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-5 bottom-6 flex flex-col justify-between"
            >
              <div className="border-t border-dashed border-[#E0E0E0]" />
              <div className="border-t border-dashed border-[#E0E0E0]" />
              <div className="border-t border-[#111111]/25" />
            </div>

            {metrics.timeline.map((bucket) => {
              const platformEntries = Object.entries(bucket.byPlatform).filter(([, c]) => c > 0);
              const val = chartMetric === 'ORDERS' ? bucket.total : bucket.revenue;
              const maxVal =
                chartMetric === 'ORDERS' ? metrics.maxBucketOrders : metrics.maxBucketRevenue;
              const barPct =
                val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 0;

              return (
                <div
                  key={bucket.key}
                  className="relative z-10 flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                >
                  {/* Hover Popover */}
                  {bucket.total > 0 && (
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 bg-[#0E0E0E] text-[#F4F3EF] border border-black px-2.5 py-1.5 font-mono text-[10px] whitespace-nowrap shadow-lg">
                      <div className="font-bold">{bucket.label}</div>
                      <div>
                        {bucket.total} ORDERS · {formatVND(bucket.revenue)}
                      </div>
                      <div className="text-[9px] text-[#EAE8E1]/80 flex flex-wrap gap-2 mt-0.5">
                        {platformEntries.map(([code, count]) => (
                          <span key={code} className="inline-flex items-center gap-1">
                            <span
                              className="w-2 h-2 inline-block"
                              style={{ background: getPlatformColorTheme(code).barBackground }}
                            />
                            {code} {count}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <span className="font-mono text-[9px] font-bold text-black opacity-80 h-3.5 leading-none">
                    {val > 0
                      ? chartMetric === 'ORDERS'
                        ? bucket.total
                        : formatCompactVnd(bucket.revenue)
                      : ''}
                  </span>

                  <div className="w-full flex-1 flex items-end">
                    {val > 0 ? (
                      <div
                        style={{ height: `${barPct}%` }}
                        className="w-full max-w-[44px] mx-auto flex flex-col-reverse overflow-hidden border border-black transition-all duration-300"
                      >
                        {platformEntries.map(([code, count]) => (
                          <div
                            key={code}
                            style={{
                              flexGrow: count,
                              background: getPlatformColorTheme(code).barBackground,
                            }}
                            className="w-full"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="w-full max-w-[44px] mx-auto h-[2px] bg-[#D4D2CA]" />
                    )}
                  </div>

                  <span className="font-mono text-[9px] text-[#555555] whitespace-nowrap">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Orders & Revenue by Platform + Platform Manager */}
        <div className="lg:col-span-5 border border-black bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-[#E0E0E0] flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
                  CHANNEL ATTRIBUTION
                </p>
                <h3 className="text-base font-black uppercase tracking-[-0.02em] mt-0.5">
                  ORDERS BY PLATFORM
                </h3>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onNavigatePlatforms}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase underline cursor-pointer"
                >
                  MANAGE <ArrowUpRight size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onNavigateOrders}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase underline cursor-pointer"
                >
                  ORDERS <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3.5">
              {metrics.platforms.map((p) => {
                const theme = getPlatformColorTheme(p.name);
                const pct =
                  filteredOrders.length > 0
                    ? Math.round((p.count / filteredOrders.length) * 100)
                    : 0;
                return (
                  <div key={p.name} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
                      <span className="inline-flex items-center gap-2 font-bold uppercase">
                        <span
                          className="w-2.5 h-2.5 inline-block shrink-0 border border-black/15"
                          style={{ background: theme.barBackground }}
                        />
                        {p.name}{' '}
                        <span className="text-[10px] font-normal text-[#555555]">({pct}%)</span>
                      </span>
                      <span className="text-[11px] font-bold">
                        {p.count} · {formatVND(p.revenue)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EAE8E1] border border-[#D4D2CA] overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, background: theme.barBackground }}
                        className="h-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Order Status Breakdown Strip */}
      <div className="border border-black bg-white p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555] pb-3 border-b border-[#E0E0E0]">
          ORDER STATUS BREAKDOWN
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4">
          {metrics.statuses.map((st) => (
            <div
              key={st.name}
              className={`border p-3.5 ${getOrderStatusCardClass(st.name)}`}
            >
              <span
                className={`inline-block px-2 py-0.5 border font-mono text-[10px] font-bold uppercase ${getOrderStatusBadgeClass(st.name)}`}
              >
                {st.name}
              </span>
              <p className="font-mono-tabular text-2xl font-black mt-2">{st.count}</p>
              <p className="font-mono text-[10px] text-[#555555] mt-1">
                {formatVND(st.revenue)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
