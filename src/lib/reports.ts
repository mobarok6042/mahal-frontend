import type { SaleRecord } from "@/lib/sales";

/** One business day added up. Money is integer minor units (cents). */
export type SalesReportTotals = {
  salesCount: number;
  productCount: number;
  subtotalMinor: number;
  vatMinor: number;
  totalMinor: number;
  costMinor: number;
  grossProfitMinor: number;
};

/** Every sale of one day, oldest first. Must match the API (mahal-backend src/business/sales.ts). */
export type SalesReport = {
  date: string;
  sales: SaleRecord[];
  totals: SalesReportTotals;
};

/** A business date key (YYYY-MM-DD) for today. Business days are counted in UTC, as the API does. */
export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/** The sales of one day. Throws if the date is refused or the request fails. */
export async function fetchSalesReport(date: string): Promise<SalesReport> {
  const res = await fetch(`/api/business/sales/report?date=${encodeURIComponent(date)}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load the report (${res.status})`);
  const body = (await res.json()) as { data: { report: SalesReport } };
  return body.data.report;
}
