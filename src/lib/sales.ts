import { z } from "zod";
import { unitSchema } from "@/lib/units";

/** Most products one sale can list. Matches the API. */
export const SALE_MAX_LINES = 50;
const PHONE_PATTERN = /^\+?[\d\s()-]{6,25}$/;

/** VAT rate as a percentage, up to two decimal places. Matches the API. */
export const vatPercentSchema = z
  .string()
  .trim()
  .regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a VAT rate from 0 to 100, up to 2 decimal places.")
  .refine((value) => Number(value) <= 100, "VAT cannot be more than 100%.");

export const saleLineSchema = z.object({
  name: z.string().trim().min(1, "Enter the product name.").max(120, "Product name must be 120 characters or fewer."),
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,3})?$/, "Enter a quantity, up to 3 decimal places.")
    .refine((value) => Number(value) > 0, "Quantity must be more than zero."),
  unit: unitSchema,
  unitPrice: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter a price with up to 2 decimal places."),
});

export const saleFormSchema = z.object({
  customerName: z.string().trim().max(120, "Customer name must be 120 characters or fewer."),
  customerPhone: z
    .string()
    .trim()
    .refine((value) => value === "" || PHONE_PATTERN.test(value), "Enter a valid phone number."),
  sellerName: z.string().trim().min(1, "Enter the seller's name.").max(120, "Seller name must be 120 characters or fewer."),
  soldDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date."),
  soldTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid time."),
  vatPercent: vatPercentSchema,
  items: z
    .array(saleLineSchema)
    .min(1, "Add at least one product.")
    .max(SALE_MAX_LINES, `A sale can have up to ${SALE_MAX_LINES} products.`),
});

export type SaleLineValues = z.infer<typeof saleLineSchema>;
export type SaleFormValues = z.infer<typeof saleFormSchema>;

/** Line total in cents, with the same rounding as the API. Zero while the line is incomplete. */
export function saleLineTotalMinor(quantity: string, unitPrice: string): number {
  if (!saleLineSchema.shape.quantity.safeParse(quantity).success) return 0;
  if (!saleLineSchema.shape.unitPrice.safeParse(unitPrice).success) return 0;
  const quantityMilli = Math.round(Number(quantity) * 1000);
  const unitPriceMinor = Math.round(Number(unitPrice) * 100);
  return Math.round((quantityMilli * unitPriceMinor) / 1000);
}

/**
 * Subtotal, VAT and total in cents, with the same rounding as the API.
 * An invalid VAT rate counts as 0 while the user is still typing.
 */
export function saleTotalsMinor(items: { quantity: string; unitPrice: string }[], vatPercent: string) {
  const subtotalMinor = items.reduce(
    (sum, item) => sum + saleLineTotalMinor(item.quantity, item.unitPrice),
    0,
  );
  const vatBasisPoints = vatPercentSchema.safeParse(vatPercent).success
    ? Math.round(Number(vatPercent) * 100)
    : 0;
  const vatMinor = Math.round((subtotalMinor * vatBasisPoints) / 10000);
  return { subtotalMinor, vatBasisPoints, vatMinor, totalMinor: subtotalMinor + vatMinor };
}

const SELLER_KEY = (businessId: string) => `mahal:seller-name:${businessId}`;

/** The seller name last used for this business on this device, or "" if none. */
export function rememberedSellerName(businessId: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(SELLER_KEY(businessId)) ?? "";
  } catch {
    return "";
  }
}

/** Keeps the seller name for the next sale. If storage is unavailable, the name is simply not kept. */
export function rememberSellerName(businessId: string, sellerName: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SELLER_KEY(businessId), sellerName);
  } catch {
    // Storage is unavailable (for example in private browsing); nothing to do.
  }
}

/** Local date and time from the form, as an ISO timestamp the API can store. Null if they do not make a valid moment. */
export function soldAtIso(date: string, time: string): string | null {
  const moment = new Date(`${date}T${time}`);
  return Number.isNaN(moment.getTime()) ? null : moment.toISOString();
}

/** Local date (YYYY-MM-DD) and time (HH:MM) for the form's defaults. */
export function nowLocalDateTime(): { date: string; time: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

export type SaleItemRecord = {
  name: string;
  quantityMilli: number;
  unit: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

export type SaleRecord = {
  id: string;
  invoiceNo: string;
  soldAt: string;
  businessDate: string;
  customerName: string;
  customerPhone: string | null;
  sellerName: string;
  items: SaleItemRecord[];
  subtotalMinor: number;
  /** VAT rate as a percentage, for example 15. */
  vatPercent: number;
  vatMinor: number;
  totalMinor: number;
};

/**
 * A product in the sale that is not in stock, or not in the quantity asked for. Quantities are in thousandths
 * of `unit`, the base unit the stock is kept in (for example kgs when the sale was entered in tons).
 */
export type StockShortfall = {
  name: string;
  unit: string;
  requestedMilli: number;
  availableMilli: number;
  reason: "not_in_stock" | "insufficient" | "other_unit";
  /** For other_unit: the unit the product is kept in. */
  keptIn?: string;
};

type ApiError = {
  code?: string;
  message?: string;
  fields?: Record<string, string[]>;
  stock?: StockShortfall[];
};

export type CreateSaleResult =
  | { ok: true; sale: SaleRecord }
  | { ok: false; status: number; error: ApiError };

/** The business's latest sales, newest first. Throws if the request fails. */
export async function fetchSales(): Promise<SaleRecord[]> {
  const res = await fetch("/api/business/sales", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load sales (${res.status})`);
  const body = (await res.json()) as { data: { sales: SaleRecord[] } };
  return body.data.sales;
}

/** Records one sale. The time comes from the form's local date and time. */
export async function createSale(values: SaleFormValues): Promise<CreateSaleResult> {
  const soldAt = soldAtIso(values.soldDate, values.soldTime);
  if (!soldAt) {
    return { ok: false, status: 400, error: { fields: { soldAt: ["Enter a valid date and time."] } } };
  }
  const res = await fetch("/api/business/sales", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      customerName: values.customerName,
      customerPhone: values.customerPhone,
      sellerName: values.sellerName,
      soldAt,
      vatPercent: values.vatPercent,
      items: values.items,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { data?: { sale: SaleRecord }; error?: ApiError };
  if (res.ok && body.data) return { ok: true, sale: body.data.sale };
  return { ok: false, status: res.status, error: body.error ?? {} };
}
