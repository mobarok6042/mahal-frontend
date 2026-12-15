"use client";

import { useEffect, useState, type ReactNode } from "react";
import PurchaseCenter from "@/components/purchase-center";
import RevenueChart from "@/components/revenue-chart";
import {
  fetchDashboardSummary,
  formatDateTime,
  formatMoney,
  formatQuantity,
  type DashboardSection,
  type DashboardSummary,
} from "@/lib/dashboard";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";
const buttonClass =
  "rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60";

/**
 * Figures for the selected dashboard section. The data loads once and stays mounted,
 * so switching sections does not refetch. Refreshes keep the previous numbers on screen, dimmed.
 */
export default function DashboardMetrics({ section }: { section: DashboardSection }) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardSummary()
      .then((data) => {
        if (cancelled) return;
        setSummary(data);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function refresh() {
    setLoading(true);
    setReloadKey((n) => n + 1);
  }

  if (!summary) {
    return failed ? (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-sm text-amber-100">
          We could not load the figures. Check your connection and try again.
        </p>
        <button type="button" onClick={refresh} disabled={loading} className={buttonClass}>
          {loading ? "Trying…" : "Try again"}
        </button>
      </div>
    ) : (
      <p className="text-sm text-white/70">Loading figures…</p>
    );
  }

  return (
    <div className={`flex flex-col gap-5 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-white/70">Updated {formatDateTime(summary.asOf)}</p>
        <button type="button" onClick={refresh} disabled={loading} className={buttonClass}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {section === "performance" ? <PerformanceSection summary={summary} /> : null}
      {section === "sell" ? <SellSection summary={summary} /> : null}
      {section === "stocks" ? <StocksSection summary={summary} /> : null}
      {section === "purchase" ? <PurchaseSection summary={summary} /> : null}
    </div>
  );
}

function PerformanceSection({ summary }: { summary: DashboardSummary }) {
  const { currency, today, month, revenueByDay } = summary;
  const margin =
    month.revenueMinor > 0 ? `${Math.round((month.grossProfitMinor / month.revenueMinor) * 100)}% margin` : "No sales this month";

  return (
    <>
      {/* The one figure this view leads with. */}
      <section aria-labelledby="today-title" className={cardClass}>
        <h2 id="today-title" className={labelClass}>
          Revenue today
        </h2>
        <p className="mt-2 text-5xl font-semibold tracking-tight">
          {formatMoney(today.revenueMinor, currency)}
        </p>
        <p className="mt-1 text-sm text-white/70">
          {today.salesCount === 1 ? "1 sale" : `${today.salesCount} sales`} so far today
        </p>
      </section>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Revenue this month" value={formatMoney(month.revenueMinor, currency)} sub={`${month.salesCount} sales`} />
        <StatTile label="Gross profit" value={formatMoney(month.grossProfitMinor, currency)} sub={margin} />
        <StatTile label="Expenses" value={formatMoney(month.expensesMinor, currency)} sub="This month" />
        <StatTile
          label="Net profit (estimate)"
          value={formatMoney(month.netProfitEstimateMinor, currency)}
          sub="Gross profit minus expenses"
        />
      </ul>

      <section aria-label="Revenue chart" className={cardClass}>
        <RevenueChart points={revenueByDay} currency={currency} />
      </section>
    </>
  );
}

function SellSection({ summary }: { summary: DashboardSummary }) {
  const { currency, today, month, recentSales } = summary;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3">
        <StatTile
          label="Sales today"
          value={formatMoney(today.revenueMinor, currency)}
          sub={today.salesCount === 1 ? "1 sale" : `${today.salesCount} sales`}
        />
        <StatTile
          label="Sales this month"
          value={formatMoney(month.revenueMinor, currency)}
          sub={month.salesCount === 1 ? "1 sale" : `${month.salesCount} sales`}
        />
      </ul>

      <section aria-labelledby="recent-title" className={cardClass}>
        <h2 id="recent-title" className={labelClass}>
          Recent sales
        </h2>
        {recentSales.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">No sales yet. Completed sales will appear here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {recentSales.map((sale) => (
              <li key={sale.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{sale.invoiceNo}</span>
                  <span className="block truncate text-xs text-white/70">
                    {sale.customerName ?? "Walk-in"} · {formatDateTime(sale.createdAt)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatMoney(sale.totalMinor, currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function StocksSection({ summary }: { summary: DashboardSummary }) {
  const { currency, stock, lowStock } = summary;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3">
        <StatTile
          label="Stock value"
          value={formatMoney(stock.valueMinor, currency)}
          sub={`${stock.productCount} active ${stock.productCount === 1 ? "product" : "products"}`}
        />
        <StatTile
          label="Low stock"
          value={String(stock.lowStockCount)}
          sub="At or below reorder level"
        />
      </ul>

      <section aria-labelledby="low-title" className={cardClass}>
        <h2 id="low-title" className={labelClass}>
          Items to reorder
        </h2>
        {lowStock.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">Nothing is below its reorder level.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {lowStock.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="truncate">{item.name}</span>
                <span className="shrink-0 tabular-nums text-amber-100">
                  {formatQuantity(item.qtyMilli, item.unit)}
                  <span className="text-white/60"> / reorder at {formatQuantity(item.reorderLevelMilli, item.unit)}</span>
                </span>
              </li>
            ))}
            {stock.lowStockCount > lowStock.length ? (
              <li className="py-2 text-xs text-white/70">+{stock.lowStockCount - lowStock.length} more</li>
            ) : null}
          </ul>
        )}
      </section>
    </>
  );
}

function PurchaseSection({ summary }: { summary: DashboardSummary }) {
  const { currency, purchases } = summary;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3">
        <StatTile
          label="Open purchase orders"
          value={String(purchases.openOrders)}
          sub="Awaiting delivery"
        />
      </ul>

      <PurchaseCenter currency={currency} />
    </>
  );
}

function StatTile({ label, value, sub }: { label: string; value: string; sub: ReactNode }) {
  return (
    <li className={cardClass}>
      <p className={labelClass}>{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-white/70">{sub}</p>
    </li>
  );
}
