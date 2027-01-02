"use client";

import { useEffect, useState, type ReactNode } from "react";
import ExpenseCenter from "@/components/expense-center";
import PurchaseCenter from "@/components/purchase-center";
import Image from "next/image";
import Link from "next/link";
import ProductMixChart from "@/components/product-mix-chart";
import RevenueChart from "@/components/revenue-chart";
import {
  fetchDashboardSummary,
  formatDateTime,
  formatDayKey,
  formatMoney,
  formatQuantity,
  type DashboardSection,
  type DashboardSummary,
} from "@/lib/dashboard";
import { categoryLabel } from "@/lib/expenses";
import {
  fetchGoods,
  isLowStock,
  removeGood,
  setGoodAlert,
  type GoodsItem,
  type PurchasePrefill,
} from "@/lib/goods";
import { kindForUnit } from "@/lib/units";
import SalesReport from "@/components/sales-report";

const cardClass = "rounded-xl border border-white/15 bg-black/20 p-4";
const labelClass = "text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70";
const buttonClass =
  "rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-60";

/**
 * Figures for the selected dashboard section. The data loads once and stays mounted,
 * so switching sections does not refetch. Refreshes keep the previous numbers on screen, dimmed.
 */
export default function DashboardMetrics({
  section,
  onSection,
}: {
  section: DashboardSection;
  /** Lets a section send the owner to another one, for "New batch" on the stocks page. */
  onSection: (section: DashboardSection) => void;
}) {
  // The good a new batch is being recorded for, and a key so each click starts the form again.
  const [batch, setBatch] = useState<{ prefill: PurchasePrefill; key: number } | null>(null);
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
      {section === "expenses" ? <ExpensesSection currency={summary.currency} onSaved={refresh} /> : null}
      {section === "sell" ? <SellSection summary={summary} /> : null}
      {section === "stocks" ? (
        <StocksSection
          summary={summary}
          onChanged={refresh}
          onNewBatch={(prefill) => {
            setBatch((current) => ({ prefill, key: (current?.key ?? 0) + 1 }));
            onSection("purchase");
          }}
        />
      ) : null}
      {section === "purchase" ? <PurchaseSection summary={summary} batch={batch} /> : null}
      {section === "reports" ? <SalesReport currency={summary.currency} /> : null}
    </div>
  );
}

function PerformanceSection({ summary }: { summary: DashboardSummary }) {
  const { currency, today, month, productMix, revenueByDay } = summary;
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

      <section aria-labelledby="performance-expenses-title" className={cardClass}>
        <h2 id="performance-expenses-title" className={labelClass}>
          Recent expenses
        </h2>
        {summary.recentExpenses.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">No expenses recorded yet. Add them in the Expenses section.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {summary.recentExpenses.map((expense) => (
              <li key={expense.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="truncate">
                  {expense.title}
                  <span className="text-white/60"> · {categoryLabel(expense.category)}</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatMoney(expense.amountMinor, summary.currency)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Revenue chart" className={cardClass}>
        <RevenueChart points={revenueByDay} currency={currency} />
      </section>

      <section aria-label="What sold this month" className={cardClass}>
        <ProductMixChart rows={productMix} currency={currency} />
      </section>
    </>
  );
}

function ExpensesSection({ currency, onSaved }: { currency: string; onSaved: () => void }) {
  return <ExpenseCenter currency={currency} onSaved={onSaved} />;
}

function SellSection({ summary }: { summary: DashboardSummary }) {
  const { currency, today, month } = summary;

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

      <section aria-labelledby="sell-page-title" className={cardClass}>
        <h2 id="sell-page-title" className={labelClass}>
          Sell center
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-white/80">
          Record a sale with the customer&apos;s details, the seller, the date and time, and every product sold.
        </p>
        <Link
          href="/sell"
          className="mt-4 inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 shadow transition-colors hover:bg-teal-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          Open sell center
        </Link>
      </section>
    </>
  );
}

function StocksSection({
  summary,
  onChanged,
  onNewBatch,
}: {
  summary: DashboardSummary;
  onChanged: () => void;
  onNewBatch: (prefill: PurchasePrefill) => void;
}) {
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
          label="Running low"
          value={String(stock.lowStockCount)}
          sub="At or below their alert level"
        />
      </ul>

      <section aria-labelledby="low-title" className={cardClass}>
        <h2 id="low-title" className={labelClass}>
          Items to reorder
        </h2>
        {lowStock.length === 0 ? (
          <p className="mt-2 text-sm text-white/70">Nothing is about to finish.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {lowStock.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                <span className="truncate">{item.name}</span>
                <span className="shrink-0 tabular-nums text-amber-100">
                  {formatQuantity(item.qtyMilli, item.unit)}
                  <span className="text-white/60"> left, alert at {formatQuantity(item.reorderLevelMilli, item.unit)}</span>
                </span>
              </li>
            ))}
            {stock.lowStockCount > lowStock.length ? (
              <li className="py-2 text-xs text-white/70">+{stock.lowStockCount - lowStock.length} more</li>
            ) : null}
          </ul>
        )}
      </section>

      <GoodsTable currency={currency} onChanged={onChanged} onNewBatch={onNewBatch} />
    </>
  );
}

/**
 * Every good the business has bought: its photo and name, when it was last bought and at what price,
 * how much has been bought in all, and how much is left. A good that has run out stays on the list,
 * marked, until the owner removes it.
 */
function GoodsTable({
  currency,
  onChanged,
  onNewBatch,
}: {
  currency: string;
  onChanged: () => void;
  onNewBatch: (prefill: PurchasePrefill) => void;
}) {
  const [goods, setGoods] = useState<GoodsItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeFailed, setRemoveFailed] = useState<string | null>(null);
  const [editingAlert, setEditingAlert] = useState<string | null>(null);
  const [alertDraft, setAlertDraft] = useState("");
  const [savingAlert, setSavingAlert] = useState<string | null>(null);
  const [alertFailed, setAlertFailed] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchGoods()
      .then((list) => {
        if (!cancelled) setGoods(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function remove(good: GoodsItem) {
    setRemoving(good.id);
    setRemoveFailed(null);
    const ok = await removeGood(good.id);
    setRemoving(null);
    if (!ok) {
      setRemoveFailed(`${good.name} could not be removed. Try again.`);
      return;
    }
    setConfirming(null);
    setReloadKey((n) => n + 1);
    // The stock value and product count on this page change with it.
    onChanged();
  }

  /** Starts a purchase of this good again, in the unit it was last bought in. */
  function newBatch(good: GoodsItem) {
    const unit = good.lastPurchaseUnit ?? good.unit;
    onNewBatch({
      name: good.name,
      kind: kindForUnit(unit),
      unit,
      piecesPerBox: unit === "boxes" && good.piecesPerBox ? String(good.piecesPerBox) : "",
    });
  }

  /** Opens the alert editor for one good, starting from the level it has now. */
  function editAlert(good: GoodsItem) {
    setAlertFailed(null);
    setAlertDraft(String(good.reorderLevelMilli / 1000));
    setEditingAlert(good.id);
  }

  async function saveAlert(good: GoodsItem) {
    setSavingAlert(good.id);
    setAlertFailed(null);
    const result = await setGoodAlert(good.id, alertDraft.trim());
    setSavingAlert(null);
    if ("error" in result) {
      setAlertFailed(`${good.name}: ${result.error}`);
      return;
    }
    const saved = result.good;
    setGoods((list) => (list ?? []).map((item) => (item.id === saved.id ? saved : item)));
    setEditingAlert(null);
    // The running-low count at the top of this page changes with it.
    onChanged();
  }

  const finished = (goods ?? []).filter((good) => good.leftMilli === 0);
  const low = (goods ?? []).filter(isLowStock);

  return (
    <section aria-labelledby="goods-title" className={cardClass}>
      <h2 id="goods-title" className={labelClass}>
        All goods
      </h2>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-amber-100">
          Could not load your goods.
        </p>
      ) : goods === null ? (
        <p className="mt-2 text-sm text-white/70">Loading goods…</p>
      ) : goods.length === 0 ? (
        <p className="mt-2 text-sm text-white/70">Nothing bought yet. Record a purchase to see it here.</p>
      ) : (
        <>
          {finished.length > 0 ? (
            <p
              role="status"
              className="mt-3 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100"
            >
              <span className="font-semibold">Out of stock:</span>{" "}
              {finished.map((good) => good.name).join(", ")}.{" "}
              {finished.length === 1
                ? "It stays on this list until you remove it. Buy a new batch to pick it up again."
                : "They stay on this list until you remove them. Buy a new batch to pick them up again."}
            </p>
          ) : null}
          {low.length > 0 ? (
            <p
              role="status"
              className="mt-3 rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm text-amber-100"
            >
              <span className="font-semibold">Running low:</span>{" "}
              {low
                .map((good) => `${good.name} (${formatQuantity(good.leftMilli ?? 0, good.unit)} left)`)
                .join(", ")}
              .{" "}
              {low.length === 1
                ? "Buy a new batch before it finishes."
                : "Buy a new batch of each before they finish."}
            </p>
          ) : null}
          {removeFailed ? (
            <p role="alert" className="mt-3 text-sm text-amber-100">
              {removeFailed}
            </p>
          ) : null}
          {alertFailed ? (
            <p role="alert" className="mt-3 text-sm text-amber-100">
              {alertFailed}
            </p>
          ) : null}

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-240 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 text-[11px] uppercase tracking-wide text-white/60">
                  <th scope="col" className="py-2 font-medium">
                    <span className="sr-only">Photo</span>
                  </th>
                  <th scope="col" className="py-2 font-medium">Product</th>
                  <th scope="col" className="py-2 font-medium">Last bought</th>
                  <th scope="col" className="py-2 text-right font-medium">Buying price</th>
                  <th scope="col" className="py-2 text-right font-medium">Bought</th>
                  <th scope="col" className="py-2 text-right font-medium">Left</th>
                  <th scope="col" className="py-2 text-right font-medium">Alert at</th>
                  <th scope="col" className="py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {goods.map((good) => (
                  <tr key={good.id} className="border-b border-white/10">
                    <td className="w-12 py-2">
                      {good.photoUrl ? (
                        <Image
                          src={good.photoUrl}
                          alt={`Photo of ${good.name}`}
                          width={40}
                          height={40}
                          unoptimized
                          className="h-10 w-10 rounded-md border border-white/20 object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 items-center justify-center rounded-md border border-dashed border-white/20 text-[10px] text-white/40"
                        >
                          No photo
                        </span>
                      )}
                    </td>
                    <td className="py-2 font-semibold">{good.name}</td>
                    <td className="py-2 text-xs text-white/80">
                      {good.lastBoughtOn ? formatDayKey(good.lastBoughtOn, "long") : "Before stock was tracked"}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {good.lastUnitPriceMinor === null ? (
                        <span className="text-white/50">—</span>
                      ) : (
                        <>
                          {formatMoney(good.lastUnitPriceMinor, currency)}
                          <span className="text-white/60"> / {good.lastPurchaseUnit}</span>
                        </>
                      )}
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatQuantity(good.boughtMilli, good.unit)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {good.leftMilli === null ? (
                        <span className="text-white/50">Not tracked</span>
                      ) : good.leftMilli === 0 ? (
                        <span className="rounded-md bg-amber-300/15 px-2 py-0.5 text-xs font-semibold text-amber-100">
                          Out of stock
                        </span>
                      ) : (
                        <>
                          {formatQuantity(good.leftMilli, good.unit)}
                          {isLowStock(good) ? (
                            <span className="ml-2 rounded-md bg-amber-300/15 px-2 py-0.5 text-xs font-semibold text-amber-100">
                              Running low
                            </span>
                          ) : null}
                        </>
                      )}
                    </td>
                    <td className="py-2 text-right text-xs">
                      {good.leftMilli === null ? (
                        <span className="text-white/50">—</span>
                      ) : editingAlert === good.id ? (
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          <label htmlFor={`alert-${good.id}`} className="sr-only">
                            Warn me when {good.name} falls to, in {good.unit}
                          </label>
                          <input
                            id={`alert-${good.id}`}
                            value={alertDraft}
                            onChange={(event) => setAlertDraft(event.target.value)}
                            inputMode="decimal"
                            autoComplete="off"
                            className="w-20 rounded-md border border-white/30 bg-black/30 px-2 py-1 text-right tabular-nums text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                          />
                          <span className="text-white/60">{good.unit}</span>
                          <button
                            type="button"
                            onClick={() => saveAlert(good)}
                            disabled={savingAlert === good.id}
                            className={buttonClass}
                          >
                            {savingAlert === good.id ? "Saving…" : "Save"}
                          </button>
                          <button type="button" onClick={() => setEditingAlert(null)} className={buttonClass}>
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => editAlert(good)}
                          aria-label={`Change the low stock alert for ${good.name}`}
                          className="rounded-md px-2 py-1 tabular-nums text-white underline decoration-dotted underline-offset-4 hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                        >
                          {good.reorderLevelMilli === 0 ? (
                            <span className="text-white/60">No alert</span>
                          ) : (
                            formatQuantity(good.reorderLevelMilli, good.unit)
                          )}
                          {good.reorderLevelSetByOwner || good.reorderLevelMilli === 0 ? null : (
                            <span className="text-white/50"> (auto)</span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      {confirming === good.id ? (
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          <span className="text-xs text-white/80">
                            Remove {good.name}?
                            {good.leftMilli ? ` This writes off ${formatQuantity(good.leftMilli, good.unit)} on hand.` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => remove(good)}
                            disabled={removing === good.id}
                            className={buttonClass}
                          >
                            {removing === good.id ? "Removing…" : "Remove"}
                          </button>
                          <button type="button" onClick={() => setConfirming(null)} className={buttonClass}>
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          <button type="button" onClick={() => newBatch(good)} className={buttonClass}>
                            New batch
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveFailed(null);
                              setConfirming(good.id);
                            }}
                            aria-label={`Remove ${good.name} from your goods`}
                            className={buttonClass}
                          >
                            Remove
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-white/60">
            An alert marked (auto) follows your buying: it sits at a fifth of the last batch you bought.
            Set your own level to keep it there, or set it to 0 to turn the alert off for that good.
          </p>
          <p className="mt-2 text-xs text-white/60">
            Removing a good takes it off this list and off the sell center. Purchases and sales already
            recorded are kept, and buying it again brings it back.
          </p>
        </>
      )}
    </section>
  );
}

function PurchaseSection({
  summary,
  batch,
}: {
  summary: DashboardSummary;
  /** Set when the owner asked for a new batch of a good on the stocks page. */
  batch: { prefill: PurchasePrefill; key: number } | null;
}) {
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

      {/* The key starts the form again, so a second "New batch" refills it even from the same page. */}
      <PurchaseCenter key={batch?.key ?? 0} currency={currency} prefill={batch?.prefill} />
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
