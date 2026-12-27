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
  /** Date of the latest purchase (YYYY-MM-DD). */
  lastBoughtOn: string | null;
  /** Price of the latest purchase in cents, per `lastPurchaseUnit`. */
  lastUnitPriceMinor: number | null;
  lastPurchaseUnit: string | null;
  photoUrl: string | null;
};

/** Every good the business has bought, sorted by name. Throws if the request fails. */
export async function fetchGoods(): Promise<GoodsItem[]> {
  const res = await fetch("/api/business/goods", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load goods (${res.status})`);
  const body = (await res.json()) as { data: { goods: GoodsItem[] } };
  return body.data.goods;
}

/**
 * Names for the product suggestions, each one once. A good bought in two base units (say pieces and kgs)
 * is one name in the list, so the seller never sees the same name twice.
 */
export function goodsNames(goods: GoodsItem[]): string[] {
  return [...new Set(goods.map((good) => good.name))];
}
