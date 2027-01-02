import { formatMoney, formatQuantity, type DashboardSummary } from "@/lib/dashboard";

type Row = DashboardSummary["productMix"][number];

/** Categorical slot 3 (aqua), dark-surface step from the dataviz palette. One series, so no legend. */
const BAR_COLOR = "#00a888";

/** A share as a percentage. Anything that rounds to zero is shown as "under 0.1%" instead of "0.0%". */
function formatShare(share: number): string {
  if (share > 0 && share < 0.001) return "<0.1%";
  return `${(share * 100).toFixed(1)}%`;
}

/** What one row sold, for the label and the table. Null where mixed units cannot be added up. */
function soldLabel(row: Row): string | null {
  return row.quantityMilli !== null && row.unit ? formatQuantity(row.quantityMilli, row.unit) : null;
}

/**
 * Each product's share of this month's revenue, biggest earner first. Shares are worked out from
 * revenue, not quantity: a shop sells kgs and pieces, which cannot be added into one whole.
 */
export default function ProductMixChart({
  rows,
  currency,
}: {
  rows: Row[];
  currency: string;
}) {
  const total = rows.reduce((sum, row) => sum + row.revenueMinor, 0);

  if (rows.length === 0 || total <= 0) {
    return (
      <figure aria-labelledby="mix-chart-title" className="flex flex-col gap-2">
        <figcaption id="mix-chart-title" className="text-sm font-semibold">
          What sold this month
        </figcaption>
        <p className="text-sm text-white/70">
          Nothing sold this month yet. Record a sale and each product&apos;s share shows up here.
        </p>
      </figure>
    );
  }

  return (
    <figure aria-labelledby="mix-chart-title" className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span id="mix-chart-title" className="text-sm font-semibold">
          What sold this month
        </span>
        <span className="text-xs text-white/70">
          {rows.length === 1 ? "1 product" : `${rows.length} products`} ·{" "}
          <span className="tabular-nums">{formatMoney(total, currency)}</span>
        </span>
      </figcaption>

      <ol className="flex flex-col gap-2.5">
        {rows.map((row, index) => {
          const share = row.revenueMinor / total;
          const sold = soldLabel(row);
          const label =
            `${row.name}: ${formatShare(share)} of this month's revenue, ` +
            `${formatMoney(row.revenueMinor, currency)}${sold ? `, ${sold} sold` : ""}`;
          return (
            <li key={row.name} className="group relative">
              <div
                role="img"
                aria-label={label}
                tabIndex={0}
                className="rounded-md outline-none focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <div aria-hidden="true" className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate">
                    {row.name}
                    {sold ? <span className="text-white/60"> · {sold}</span> : null}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatShare(share)}
                    <span className="text-white/60"> · {formatMoney(row.revenueMinor, currency, true)}</span>
                  </span>
                </div>
                {/* The track shows the whole month, so every bar is read against the same scale. */}
                <div aria-hidden="true" className="mt-1 h-2.5 w-full rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-[filter] group-hover:brightness-110"
                    style={{ width: `${Math.max(share * 100, 0.75)}%`, backgroundColor: BAR_COLOR }}
                  />
                </div>
              </div>

              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-0 z-10 hidden whitespace-nowrap rounded-md border border-white/20 bg-slate-900/95 px-2 py-1 text-xs shadow-lg group-hover:block group-focus-within:block ${
                  index === 0 ? "top-full mt-1" : "bottom-full mb-1"
                }`}
              >
                <span className="block text-white/70">{row.name}</span>
                <span className="block font-semibold tabular-nums text-white">
                  {formatMoney(row.revenueMinor, currency)} · {formatShare(share)}
                </span>
                {sold ? <span className="block tabular-nums text-white/70">{sold} sold</span> : null}
              </span>
            </li>
          );
        })}
      </ol>

      <details className="text-xs text-white/70">
        <summary className="cursor-pointer select-none underline-offset-4 hover:underline">
          View as table
        </summary>
        <table className="mt-2 w-full border-collapse text-left">
          <caption className="sr-only">Each product&apos;s share of this month&apos;s revenue</caption>
          <thead>
            <tr className="border-b border-white/15">
              <th scope="col" className="py-1 font-medium">Product</th>
              <th scope="col" className="py-1 text-right font-medium">Sold</th>
              <th scope="col" className="py-1 text-right font-medium">Revenue</th>
              <th scope="col" className="py-1 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-b border-white/10">
                <td className="py-1">{row.name}</td>
                <td className="py-1 text-right tabular-nums">{soldLabel(row) ?? "—"}</td>
                <td className="py-1 text-right tabular-nums text-white">
                  {formatMoney(row.revenueMinor, currency)}
                </td>
                <td className="py-1 text-right tabular-nums text-white">
                  {formatShare(row.revenueMinor / total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
