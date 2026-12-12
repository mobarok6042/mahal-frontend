import { z } from "zod";

/** Must match the API's lists (mahal-backend src/business/business.ts). */
export const BUSINESS_TYPES = [
  { value: "retail", label: "Retail shop" },
  { value: "grocery", label: "Grocery" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "restaurant", label: "Restaurant or café" },
  { value: "wholesale", label: "Wholesale" },
  { value: "electronics", label: "Electronics" },
  { value: "clothing", label: "Clothing" },
  { value: "other", label: "Other" },
] as const;

export const CURRENCIES = [
  { value: "BDT", label: "BDT – Bangladeshi taka" },
  { value: "USD", label: "USD – US dollar" },
  { value: "INR", label: "INR – Indian rupee" },
  { value: "EUR", label: "EUR – Euro" },
  { value: "GBP", label: "GBP – British pound" },
] as const;

type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];
type Currency = (typeof CURRENCIES)[number]["value"];

const typeValues = BUSINESS_TYPES.map((t) => t.value) as [BusinessType, ...BusinessType[]];
const currencyValues = CURRENCIES.map((c) => c.value) as [Currency, ...Currency[]];

export const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(120, "Name must be 120 characters or fewer."),
  type: z.enum(typeValues, "Choose a business type."),
  currency: z.enum(currencyValues, "Choose a currency."),
  phone: z.string().trim().max(30, "Phone must be 30 characters or fewer."),
  address: z.string().trim().max(300, "Address must be 300 characters or fewer."),
});

export type CreateBusinessValues = z.infer<typeof createBusinessSchema>;

export type Business = {
  id: string;
  name: string;
  type: BusinessType;
  currency: Currency;
  phone: string | null;
  address: string | null;
  createdAt: string;
};

export function businessTypeLabel(value: string): string {
  return BUSINESS_TYPES.find((t) => t.value === value)?.label ?? value;
}

type ApiError = { code?: string; message?: string; fields?: Record<string, string[]> };

/** The signed-in user's business, or null if they have not created one. */
export async function fetchMyBusiness(): Promise<Business | null> {
  const res = await fetch("/api/business", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load business (${res.status})`);
  const body = (await res.json()) as { data: { business: Business | null } };
  return body.data.business;
}

export async function createBusiness(
  values: CreateBusinessValues,
): Promise<{ business: Business } | { error: ApiError; status: number }> {
  const res = await fetch("/api/business", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(values),
  });
  const body = (await res.json().catch(() => ({}))) as {
    data?: { business: Business };
    error?: ApiError;
  };
  if (res.ok && body.data) return { business: body.data.business };
  return { error: body.error ?? {}, status: res.status };
}
