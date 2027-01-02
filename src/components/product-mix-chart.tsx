"use client";

import { useState } from "react";
import { formatMoney, formatQuantity, type DashboardSummary } from "@/lib/dashboard";

type Row = DashboardSummary["productMix"][number];
type View = "revenue" | "quantity";

/** Categorical slot 3 (aqua), dark-surface step from the dataviz palette. One series, so no legend. */
const BAR_COLOR = "#00a888";
/** Products drawn one by one in each chart. The rest are added up as one "Other" bar. */
const BARS = 8;

/** A share as a percentage. Anything that rounds to zero is shown as "under 0.1%" instead of "0.0%". */
function formatShare(share: number): string {
  if (share > 0 && share < 0.001) return "<0.1%";
  return `${(share * 100).toFixed(1)}%`;
}

/** One bar, already worked out: everything the chart and the table need to draw it. */
type Bar = {
  name: string;
  /** The second figure, shown in muted text beside the name. */
  note: string | null;
  /** Share of its own chart's whole, from 0 to 1. */
  share: number;
  revenueMinor: number;
  /** Quantity sold, spelled out. Null where units cannot be added up. */
  sold: string | null;
};

/** One chart. The quantity view has one of these per unit, because kgs and pieces are separate wholes. */
type Group = { key: string; heading: string | null; bars: Bar[] };

/** Each product's share of the month's revenue. Products past the first few become one "Other" bar. */
function byRevenue(rows: Row[]): Group[] {
  const total = rows.reduce((sum, row) => sum + row.revenueMinor, 0);
  if (total <= 0) return [];

  const sold = (row: Row) =>
    row.quantityMilli !== null && row.unit ? formatQuantity(row.quantityMilli, row.unit) : null;
  const named = rows.slice(0, BARS);
  const rest = rows.slice(BARS);
  const bars: Bar[] = named.map((row) => ({
    name: row.name,
    note: sold(row),
    share: row.revenueMinor / total,
    revenueMinor: row.revenueMinor,
    sold: sold(row),
  }));

  if (rest.length > 1) {
    const revenueMinor = rest.reduce((sum, row) => sum + row.revenueMinor, 0);
    bars.push({
      name: `Other (${rest.length} products)`,
      note: null,
      share: revenueMinor / total,
      revenueMinor,
      sold: null,
    });
  } else if (rest.length === 1) {
    const row = rest[0]!;
    bars.push({
      name: row.name,
      note: sold(row),
      share: row.revenueMinor / total,
      revenueMinor: row.revenueMinor,
      sold: sold(row),
    });
  }

  return [{ key: "revenue", heading: null, bars }];
}

/**
 * Each product's share of the quantity sold, one chart per unit. Weight and count are separate
 * wholes: 1,000 kgs and 200 pieces cannot be added into one total, so they are never put on one scale.
 */
function byQuantity(rows: Row[], currency: string): Group[] {
  const countable = rows.filter(
    (row): row is Row & { quantityMilli: number; unit: string } => row.quantityMilli !== null && row.unit !== null,
  );

  const units = new Map<string, (Row & { quantityMilli: number; unit: string })[]>();
  for (const row of countable) {
    units.set(row.unit, [...(units.get(row.unit) ?? []), row]);
  }

  return [...units.entries()]
    // The unit that earns the most is the one the shop cares about first.
    .sort((a, b) => sumRevenue(b[1]) - sumRevenue(a[1]))
    .map(([unit, group]) => {
      const total = group.reduce((sum, row) => sum + row.quantityMilli, 0);
      const ranked = [...group].sort((a, b) => b.quantityMilli - a.quantityMilli);
      const named = ranked.slice(0, BARS);
      const rest = ranked.slice(BARS);
      const bars: Bar[] = named.map((row) => ({
        name: row.name,
        note: formatMoney(row.revenueMinor, currency, true),
        share: total > 0 ? row.quantityMilli / total : 0,
        revenueMinor: row.revenueMinor,
        sold: formatQuantity(row.quantityMilli, row.unit),
      }));
      if (rest.length > 0) {
        const quantityMilli = rest.reduce((sum, row) => sum + row.quantityMilli, 0);
        const revenueMinor = sumRevenue(rest);
        bars.push({
          name: rest.length === 1 ? rest[0]!.name : `Other (${rest.length} products)`,
          note: formatMoney(revenueMinor, currency, true),
          share: total > 0 ? quantityMilli / total : 0,
          revenueMinor,
          sold: formatQuantity(quantityMilli, unit),
        });
      }
      return { key: unit, heading: `${formatQuantity(total, unit)} sold`, bars };
    });
}

function sumRevenue(rows: { revenueMinor: number }[]): number {
  return rows.reduce((sum, row) => sum + row.revenueMinor, 0);
}

const toggleClass =
  "rounded-md px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-300";

/**
 * What each product sold this month, either as a share of the money taken or as a share of the
 * quantity shifted. The two answer different questions, so they are never mixed on one scale.
 */
export default function ProductMixChart({
  rows,
  currency,
}: {
  rows: Row[];
  currency: string;
}) {
  const [view, setView] = useState<View>("revenue");
  const groups = view === "revenue" ? byRevenue(rows) : byQuantity(rows, currency);
  const total = sumRevenue(rows);
  // The quantity view can only show goods counted in a single unit.
  const leftOut = rows.length - rows.filter((row) => row.quantityMilli !== null && row.unit !== null).length;

  const title = (
    <span id="mix-chart-title" className="text-sm font-semibold">
      What sold this month
    </span>
  );

  if (rows.length === 0 || total <= 0) {
    return (
      <figure aria-labelledby="mix-chart-title" className="flex flex-col gap-2">
        <figcaption>{title}</figcaption>
        <p className="text-sm text-white/70">
          Nothing sold this month yet. Record a sale and each product&apos;s share shows up here.
        </p>
      </figure>
    );
  }

  return (
    <figure aria-labelledby="mix-chart-title" className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        {title}
        <span className="flex items-center gap-1 rounded-lg border border-white/20 p-0.5">
          {(["revenue", "quantity"] as View[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setView(option)}
              aria-pressed={view === option}
              className={`${toggleClass} ${
                view === option ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10"
              }`}
            >
              {option === "revenue" ? "By money" : "By quantity"}
            </button>
          ))}
        </span>
      </figcaption>

      <p className="text-xs text-white/60">
        {view === "revenue"
          ? `Share of this month's revenue, ${formatMoney(total, currency)} in all.`
          : "Share of the quantity sold. Weight and count are counted apart, because they cannot be added together."}
      </p>

      {groups.length === 0 ? (
        <p className="text-sm text-white/70">
          Nothing sold this month can be counted in a single unit yet.
        </p>
      ) : null}

      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-2.5">
          {group.heading ? (
            <h3 className="text-xs font-semibold uppercase tracking-wide text-white/60">{group.heading}</h3>
          ) : null}
          <ol className="flex flex-col gap-2.5">
            {group.bars.map((bar, index) => {
              const label =
                `${bar.name}: ${formatShare(bar.share)} of ` +
                (view === "revenue"
                  ? `this month's revenue, ${formatMoney(bar.revenueMinor, currency)}${bar.sold ? `, ${bar.sold} sold` : ""}`
                  : `the ${group.heading ?? ""}, ${bar.sold ?? ""}, ${formatMoney(bar.revenueMinor, currency)}`);
              return (
                <li key={`${group.key}:${bar.name}`} className="group relative">
                  <div
                    role="img"
                    aria-label={label}
                    tabIndex={0}
                    className="rounded-md outline-none focus-visible:outline-2 focus-visible:outline-amber-300"
                  >
                    <div aria-hidden="true" className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate">
                        {bar.name}
                        {bar.note ? <span className="text-white/60"> · {bar.note}</span> : null}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatShare(bar.share)}
                        <span className="text-white/60">
                          {" · "}
                          {view === "revenue" ? formatMoney(bar.revenueMinor, currency, true) : bar.sold}
                        </span>
                      </span>
                    </div>
                    {/* The track is the whole chart, so every bar is read against the same scale. */}
                    <div aria-hidden="true" className="mt-1 h-2.5 w-full rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-[filter] group-hover:brightness-110"
                        style={{ width: `${Math.max(bar.share * 100, 0.75)}%`, backgroundColor: BAR_COLOR }}
                      />
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-0 z-10 hidden whitespace-nowrap rounded-md border border-white/20 bg-slate-900/95 px-2 py-1 text-xs shadow-lg group-hover:block group-focus-within:block ${
                      index === 0 ? "top-full mt-1" : "bottom-full mb-1"
                    }`}
                  >
                    <span className="block text-white/70">{bar.name}</span>
                    <span className="block font-semibold tabular-nums text-white">
                      {formatMoney(bar.revenueMinor, currency)} · {formatShare(bar.share)}
                    </span>
                    {bar.sold ? <span className="block tabular-nums text-white/70">{bar.sold} sold</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ))}

      {view === "quantity" && leftOut > 0 ? (
        <p className="text-xs text-white/60">
          {leftOut === 1 ? "1 product is" : `${leftOut} products are`} left out here, because what sold
          cannot be added up in one unit. {leftOut === 1 ? "It is" : "They are"} still counted by money.
        </p>
      ) : null}

      <details className="text-xs text-white/70">
        <summary className="cursor-pointer select-none underline-offset-4 hover:underline">
          View as table
        </summary>
        <table className="mt-2 w-full border-collapse text-left">
          <caption className="sr-only">
            {view === "revenue"
              ? "Each product's share of this month's revenue"
              : "Each product's share of the quantity sold this month, counted within its own unit"}
          </caption>
          <thead>
            <tr className="border-b border-white/15">
              <th scope="col" className="py-1 font-medium">Product</th>
              <th scope="col" className="py-1 text-right font-medium">Sold</th>
              <th scope="col" className="py-1 text-right font-medium">Revenue</th>
              <th scope="col" className="py-1 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {groups.flatMap((group) =>
              group.bars.map((bar) => (
                <tr key={`${group.key}:${bar.name}`} className="border-b border-white/10">
                  <td className="py-1">{bar.name}</td>
                  <td className="py-1 text-right tabular-nums">{bar.sold ?? "—"}</td>
                  <td className="py-1 text-right tabular-nums text-white">
                    {formatMoney(bar.revenueMinor, currency)}
                  </td>
                  <td className="py-1 text-right tabular-nums text-white">{formatShare(bar.share)}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
