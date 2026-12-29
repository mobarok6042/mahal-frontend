"use client";

import { useEffect, useState } from "react";
import { inputClass, primaryButtonClass } from "@/components/text-field";
import { formatDayKey, formatMoney, formatQuantity } from "@/lib/dashboard";
import { fetchSalesReport, todayKey, type SalesReport } from "@/lib/reports";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";

function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/**
 * The sales of one day: who bought, what they bought and what each bill came to, with the day
 * added up. The owner picks the day; it opens on today.
 */
export default function SalesReport({ currency }: { currency: string }) {
  // The date in the field, and the date the report on screen is for.
  const [date, setDate] = useState(todayKey);
  const [shownDate, setShownDate] = useState(todayKey);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  // Bumped on every "Show sales", so asking for the same day again still reloads it.
  const [reloadKey, setReloadKey] = useState(0);

  /** Loads the report for a day, from the form or the Today button. */
  function show(day: string) {
    setLoading(true);
    setShownDate(day);
    setReloadKey((key) => key + 1);
  }

  useEffect(() => {
    let cancelled = false;
    fetchSalesReport(shownDate)
      .then((data) => {
        if (cancelled) return;
        setReport(data);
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
  }, [shownDate, reloadKey]);

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="report-day-title" className={cardClass}>
        <h2 id="report-day-title" className={labelClass}>
          Choose a day
        </h2>
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            show(date);
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-date" className="text-xs font-medium text-white/80">
              Date
            </label>
            <input
              id="report-date"
              type="date"
              value={date}
              max={todayKey()}
              onChange={(event) => setDate(event.target.value)}
              className={`${inputClass} w-48`}
            />
          </div>
          <button type="submit" disabled={loading || !date} className={`${primaryButtonClass} sm:w-auto`}>
            {loading ? "Loading…" : "Show sales"}
          </button>
          {date !== todayKey() ? (
            <button
              type="button"
              onClick={() => {
                setDate(todayKey());
                show(todayKey());
              }}
              className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              Today
            </button>
          ) : null}
        </form>
      </section>

      {failed ? (
        <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
          We could not load the report for this day. Try again.
        </p>
      ) : null}

      {report ? (
        <div className={`flex flex-col gap-5 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
          <section aria-labelledby="report-totals-title">
            <h2 id="report-totals-title" className="sr-only">
              Totals for {formatDayKey(report.date, "long")}
            </h2>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile label="Sales" value={String(report.totals.salesCount)} sub={formatDayKey(report.date, "long")} />
              <Tile
                label="Billed"
                value={formatMoney(report.totals.totalMinor, currency)}
                sub={`${formatMoney(report.totals.vatMinor, currency)} of it VAT`}
              />
              <Tile
                label="Revenue"
                value={formatMoney(report.totals.subtotalMinor, currency)}
                sub="Before VAT"
              />
              <Tile
                label="Gross profit"
                value={formatMoney(report.totals.grossProfitMinor, currency)}
                sub={`Goods cost ${formatMoney(report.totals.costMinor, currency)}`}
              />
            </ul>
          </section>

          <section aria-labelledby="report-sales-title" className={cardClass}>
            <h2 id="report-sales-title" className={labelClass}>
              Sales on {formatDayKey(report.date, "long")}
            </h2>
            {report.sales.length === 0 ? (
              <p className="mt-2 text-sm text-white/70">No sales were recorded on this day.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-200 border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/15 text-[11px] uppercase tracking-wide text-white/60">
                      <th scope="col" className="py-2 font-medium">Invoice</th>
                      <th scope="col" className="py-2 font-medium">Time</th>
                      <th scope="col" className="py-2 font-medium">Customer</th>
                      <th scope="col" className="py-2 font-medium">Seller</th>
                      <th scope="col" className="py-2 font-medium">Products</th>
                      <th scope="col" className="py-2 text-right font-medium">Bill</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sales.map((sale) => (
                      <tr key={sale.id} className="border-b border-white/10 align-top">
                        <td className="py-2 font-semibold">{sale.invoiceNo}</td>
                        <td className="py-2 text-white/80">{timeOfDay(sale.soldAt)}</td>
                        <td className="py-2">
                          {sale.customerName}
                          {sale.customerPhone ? (
                            <span className="block text-xs text-white/60">{sale.customerPhone}</span>
                          ) : null}
                        </td>
                        <td className="py-2 text-white/80">{sale.sellerName}</td>
                        <td className="py-2">
                          <ul className="flex flex-col gap-0.5">
                            {sale.items.map((item, position) => (
                              <li key={`${sale.id}-${position}`} className="text-xs text-white/80">
                                <span className="text-white">{item.name}</span>{" "}
                                {formatQuantity(item.quantityMilli, item.unit)} ×{" "}
                                {formatMoney(item.unitPriceMinor, currency)} ={" "}
                                <span className="tabular-nums">{formatMoney(item.lineTotalMinor, currency)}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="py-2 text-right">
                          <span className="block tabular-nums font-semibold">
                            {formatMoney(sale.totalMinor, currency)}
                          </span>
                          <span className="block text-xs text-white/60">
                            {formatMoney(sale.subtotalMinor, currency)} + {sale.vatPercent}% VAT
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={5} className="pt-3 text-right text-sm font-normal text-white/80">
                        {report.totals.salesCount} {report.totals.salesCount === 1 ? "sale" : "sales"},{" "}
                        {report.totals.productCount}{" "}
                        {report.totals.productCount === 1 ? "product" : "products"}
                      </th>
                      <td className="pt-3 text-right text-lg font-semibold tabular-nums">
                        {formatMoney(report.totals.totalMinor, currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : loading ? (
        <p className="text-sm text-white/70">Loading the report…</p>
      ) : null}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <li className={cardClass}>
      <p className={labelClass}>{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-white/70">{sub}</p>
    </li>
  );
}
