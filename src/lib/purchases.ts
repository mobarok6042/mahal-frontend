import { z } from "zod";
import { productKindSchema, unitSchema, unitsForKind } from "@/lib/units";

/** Photo limit before encoding. Base64 adds about a third, which stays under the API's limit. */
export const PHOTO_MAX_BYTES = 500 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const purchaseFields = {
  name: z.string().trim().min(1, "Enter the item name.").max(120, "Name must be 120 characters or fewer."),
  /** What the product is, which decides the units it can be bought in. */
  kind: productKindSchema,
  quantity: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,3})?$/, "Enter a quantity, up to 3 decimal places.")
    .refine((value) => Number(value) > 0, "Quantity must be more than zero."),
  unit: unitSchema,
  /** How many pieces one box holds. Asked for only when buying by the box. */
  piecesPerBox: z
    .string()
    .trim()
    .regex(/^\d{0,5}$/, "Enter how many pieces are in a box.")
    .optional(),
  unitPrice: z
    .string()
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter a price with up to 2 decimal places."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date."),
  photo: z
    .instanceof(File)
    .refine((file) => (PHOTO_TYPES as readonly string[]).includes(file.type), "Use a JPEG, PNG or WebP image.")
    .refine((file) => file.size <= PHOTO_MAX_BYTES, "Photo must be under 500 KB.")
    .optional(),
};

export const purchaseFormSchema = z.object(purchaseFields).superRefine((values, ctx) => {
  // The unit list follows the kind, so a mismatch means the kind changed after the unit was chosen.
  if (values.kind && !unitsForKind(values.kind).includes(values.unit)) {
    ctx.addIssue({
      code: "custom",
      path: ["unit"],
      message: `A ${values.kind} is counted in ${unitsForKind(values.kind).join(", ")}.`,
    });
  }
  // A quantity in boxes means nothing until the box size is known.
  if (values.unit === "boxes" && Number(values.piecesPerBox) < 1) {
    ctx.addIssue({ code: "custom", path: ["piecesPerBox"], message: "Enter how many pieces are in a box." });
  }
});

export type PurchaseFormValues = z.infer<typeof purchaseFormSchema>;

/** Same rounding as the API: quantity in thousandths, price in cents, total rounded half up. */
export function purchaseTotalMinor(quantity: string, unitPrice: string): number | null {
  if (!purchaseFields.quantity.safeParse(quantity).success) return null;
  if (!purchaseFields.unitPrice.safeParse(unitPrice).success) return null;
  const quantityMilli = Math.round(Number(quantity) * 1000);
  const unitPriceMinor = Math.round(Number(unitPrice) * 100);
  return Math.round((quantityMilli * unitPriceMinor) / 1000);
}

export type PurchaseRecord = {
  id: string;
  name: string;
  quantityMilli: number;
  unit: string;
  /** Pieces in one box, for a purchase bought by the box. */
  piecesPerBox: number | null;
  unitPriceMinor: number;
  totalMinor: number;
  businessDate: string;
  /** Optimized image address, or null when the purchase has no photo. */
  photoUrl: string | null;
  createdAt: string;
};

type ApiError = { code?: string; message?: string; fields?: Record<string, string[]> };

export type CreatePurchaseResult =
  | { ok: true; purchase: PurchaseRecord }
  | { ok: false; status: number; error: ApiError };

/** The business's latest purchases. Throws if the request fails. */
export async function fetchPurchases(): Promise<PurchaseRecord[]> {
  const res = await fetch("/api/business/purchases", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load purchases (${res.status})`);
  const body = (await res.json()) as { data: { purchases: PurchaseRecord[] } };
  return body.data.purchases;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Saves one purchase. The photo, if any, is sent inline as a data URL. */
export async function createPurchase(values: PurchaseFormValues): Promise<CreatePurchaseResult> {
  const photo = values.photo ? await readAsDataUrl(values.photo) : undefined;
  const res = await fetch("/api/business/purchases", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: values.name,
      kind: values.kind,
      quantity: values.quantity,
      ...(values.unit === "boxes" ? { piecesPerBox: values.piecesPerBox } : {}),
      unit: values.unit,
      unitPrice: values.unitPrice,
      date: values.date,
      ...(photo ? { photo } : {}),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    data?: { purchase: PurchaseRecord };
    error?: ApiError;
  };
  if (res.ok && body.data) return { ok: true, purchase: body.data.purchase };
  return { ok: false, status: res.status, error: body.error ?? {} };
}
