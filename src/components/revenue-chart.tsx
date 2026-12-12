import { formatDayKey, formatMoney, type DashboardSummary } from "@/lib/dashboard";

type Point = DashboardSummary["revenueByDay"][number];

/** Categorical slot 3 (aqua), dark-surface step from the dataviz palette. Single series, so no legend. */
const BAR_COLOR = "#00a888";

/** Plot area height, with headroom above the tallest bar for its tip label. */
const PLOT_CLASS = "relative h-44";
const BARS_AREA = "absolute inset-x-0 bottom-0 top-6";

/** Round up to one significant digit so the axis ends on a clean number. Zero revenue uses a 1.00 scale. */
function niceCeiling(value: number): number {
  if (value <= 0) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

export default function RevenueChart({
  points,
  currency,
}: {
  points: Point[];
  currency: string;
}) {
  const max = Math.max(0, ...points.map((p) => p.revenueMinor));
  const scale = niceCeiling(max);
  const total = points.reduce((sum, p) => sum + p.revenueMinor, 0);
  const todayIndex = points.length - 1;
  const ticks = [scale, scale / 2, 0];
  const share = (value: number) => `${(value / scale) * 100}%`;

  return (
    <figure aria-labelledby="revenue-chart-title" className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span id="revenue-chart-title" className="text-sm font-semibold">
          Revenue, last 7 days
        </span>
        <span className="text-xs text-white/70">
          Total <span className="tabular-nums">{formatMoney(total, currency)}</span>
        </span>
      </figcaption>

      <div className="flex gap-2">
        {/* Axis ticks. Values are also in the tooltips and the table view. */}
        <div aria-hidden="true" className={`${PLOT_CLASS} w-14 shrink-0`}>
          <div className={BARS_AREA}>
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 translate-y-1/2 text-right text-[11px] tabular-nums text-white/70"
                style={{ bottom: share(tick) }}
              >
                {formatMoney(tick, currency, true)}
              </span>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className={PLOT_CLASS}>
            <div aria-hidden="true" className={BARS_AREA}>
              {[0, scale / 2, scale].map((line) => (
                <div
                  key={line}
                  className={`absolute inset-x-0 border-t ${line === 0 ? "border-white/40" : "border-white/12"}`}
                  style={{ bottom: share(line) }}
                />
              ))}
            </div>

            <ol className={`${BARS_AREA} flex items-end`}>
              {points.map((point, index) => {
                const label = `${formatDayKey(point.date, "short")}: ${formatMoney(point.revenueMinor, currency)}`;
                const height = share(point.revenueMinor);
                return (
                  <li key={point.date} className="group relative flex h-full flex-1 flex-col justify-end">
                    {/* The whole column is the hit target, not just the painted bar. */}
                    <div
                      role="img"
                      aria-label={label}
                      tabIndex={0}
                      className="flex h-full w-full flex-col justify-end rounded-md outline-none focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <div
                        aria-hidden="true"
                        className="mx-auto w-full max-w-[24px] rounded-t-[4px] transition-[filter] group-hover:brightness-110"
                        style={{ height, backgroundColor: BAR_COLOR }}
                      />
                    </div>

                    {index === todayIndex && point.revenueMinor > 0 ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[11px] font-medium tabular-nums text-white"
                        style={{ bottom: `calc(${height} + 4px)` }}
                      >
                        {formatMoney(point.revenueMinor, currency, true)}
                      </span>
                    ) : null}

                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-white/20 bg-slate-900/95 px-2 py-1 text-xs shadow-lg group-hover:block group-focus-within:block"
                    >
                      <span className="block text-white/70">{formatDayKey(point.date, "short")}</span>
                      <span className="block font-semibold tabular-nums text-white">
                        {formatMoney(point.revenueMinor, currency)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <ol className="mt-2 flex">
            {points.map((point) => (
              <li
                key={point.date}
                aria-hidden="true"
                className="flex-1 text-center text-[11px] text-white/70"
              >
                {formatDayKey(point.date, "short")}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <details className="text-xs text-white/70">
        <summary className="cursor-pointer select-none underline-offset-4 hover:underline">
          View as table
        </summary>
        <table className="mt-2 w-full border-collapse text-left">
          <caption className="sr-only">Daily revenue, last 7 days</caption>
          <thead>
            <tr className="border-b border-white/15">
              <th scope="col" className="py-1 font-medium">Day</th>
              <th scope="col" className="py-1 text-right font-medium">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.date} className="border-b border-white/10">
                <td className="py-1">{formatDayKey(point.date, "long")}</td>
                <td className="py-1 text-right tabular-nums text-white">
                  {formatMoney(point.revenueMinor, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
