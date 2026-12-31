/** One good the business has bought. Must match the API (mahal-backend src/business/goods.ts). */
export type GoodsItem = {
  id: string;
  name: string;
  /** The base unit stock is kept in: pieces, kgs or liters. */
  unit: string;
  /** Everything bought so far, in thousandths of `unit`. */
  boughtMilli: number;
  /** Stock on hand, in thousandths of `unit`. Null for goods bought before stock was tracked. */
  leftMilli: number | null;
  /** Pieces in a box, from the latest purchase by the box. Null when it was never bought that way. */
  piecesPerBox: number | null;
  /** Date of the latest purchase (YYYY-MM-DD). */
  lastBoughtOn: string | null;
  /** Price of the latest purchase in cents, per `lastPurchaseUnit`. */
  lastUnitPriceMinor: number | null;
  lastPurchaseUnit: string | null;
  photoUrl: string | null;
};

/** What a new batch of a good starts the purchase form with. */
export type PurchasePrefill = {
  name: string;
  kind: string;
  unit: string;
  piecesPerBox: string;
};

/** Every good the business has bought, sorted by name. Throws if the request fails. */
export async function fetchGoods(): Promise<GoodsItem[]> {
  const res = await fetch("/api/business/goods", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load goods (${res.status})`);
  const body = (await res.json()) as { data: { goods: GoodsItem[] } };
  return body.data.goods;
}

/**
 * Takes a good off the goods list. Past purchases and sales are kept; what is left on hand is written
 * off. Returns false if it could not be removed.
 */
export async function removeGood(id: string): Promise<boolean> {
  const res = await fetch(`/api/business/goods/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "include",
  });
  return res.ok;
}
