/** Must match the API's summary (mahal-backend src/business/dashboard.ts). Money is integer minor units (cents). */
export type DashboardSummary = {
  currency: string;
  asOf: string;
  today: { salesCount: number; revenueMinor: number };
  month: {
    salesCount: number;
    revenueMinor: number;
    costMinor: number;
    grossProfitMinor: number;
    expensesMinor: number;
    netProfitEstimateMinor: number;
  };
  stock: { valueMinor: number; productCount: number; lowStockCount: number };
  lowStock: { id: string; name: string; unit: string; qtyMilli: number; reorderLevelMilli: number }[];
  recentSales: { id: string; invoiceNo: string; customerName: string | null; totalMinor: number; createdAt: string }[];
  recentExpenses: { id: string; title: string; category: string; amountMinor: number; businessDate: string }[];
  purchases: { openOrders: number };
  /**
   * What sold this month, biggest earner first, as a share of the month's revenue. Products past the
   * first few are added up as one "Other" row, so the rows always sum to the month.
   */
  productMix: {
    name: string;
    revenueMinor: number;
    /** Quantity sold, in thousandths of `unit`. Null where it cannot be added up in one unit. */
    quantityMilli: number | null;
    unit: string | null;
  }[];
  revenueByDay: { date: string; revenueMinor: number }[];
};

/** The signed-in user's business figures. Throws if the request fails. */
export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const res = await fetch("/api/business/dashboard", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load the dashboard (${res.status})`);
  const body = (await res.json()) as { data: { summary: DashboardSummary } };
  return body.data.summary;
}

/** Formats minor units (cents) as money. Compact is for axis ticks and chart tips only. */
export function formatMoney(minor: number, currency: string, compact = false): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    minimumFractionDigits: compact ? 0 : 2,
    maximumFractionDigits: compact ? 1 : 2,
  }).format(minor / 100);
}

/** Formats a quantity stored in thousandths of a unit, e.g. 2500 -> "2.5 kg". */
export function formatQuantity(qtyMilli: number, unit: string): string {
  const qty = (qtyMilli / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 });
  return `${qty} ${unit}`;
}

/** A business-local date key (YYYY-MM-DD) as a weekday, or as a full date. */
export function formatDayKey(key: string, style: "short" | "long" = "short"): string {
  const date = new Date(`${key}T00:00:00Z`);
  return date.toLocaleDateString("en-US", {
    weekday: style === "short" ? "short" : "long",
    month: style === "long" ? "short" : undefined,
    day: style === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

/** Side navigation sections, in display order. */
export const DASHBOARD_SECTIONS = [
  { id: "purchase", label: "Purchase center" },
  { id: "sell", label: "Sell center" },
  { id: "expenses", label: "Expenses" },
  { id: "performance", label: "Performance" },
  { id: "stocks", label: "Stocks" },
  { id: "reports", label: "Sales report" },
] as const;

export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number]["id"];

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
