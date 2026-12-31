import { z } from "zod";

/**
 * Units a purchase or sale can use. The API keeps stock in a base unit and converts (1 ton = 1000 kgs,
 * 1 dozen = 12 pieces), so goods bought in tons can be sold in kgs. Must match the API's unit list.
 */
export const UNITS = ["pieces", "dozens", "boxes", "kgs", "tons", "liters"] as const;

export const UNIT_OPTIONS = UNITS.map((unit) => ({ value: unit, label: unit }));

/** Shown under the product fields so people know how units are counted. */
export const UNIT_NOTE =
  "1 ton = 1000 kgs, 1 dozen = 12 pieces. A box counts as the pieces you say it holds.";

/**
 * What a good physically is, and the units it can be counted in: grain by weight, liquid by volume,
 * a package by the number of items. Must match the API's product kinds.
 */
export const PRODUCT_KINDS = {
  grain: { label: "Grain — counted by weight", units: ["kgs", "tons"] },
  liquid: { label: "Liquid — counted by volume", units: ["liters"] },
  package: { label: "Package — counted by the item", units: ["pieces", "dozens", "boxes"] },
} as const;

export type ProductKind = keyof typeof PRODUCT_KINDS;

export const PRODUCT_KIND_OPTIONS = (Object.keys(PRODUCT_KINDS) as ProductKind[]).map((kind) => ({
  value: kind,
  label: PRODUCT_KINDS[kind].label,
}));

/** A product kind must be one of PRODUCT_KINDS. Empty means nothing has been chosen yet. */
export const productKindSchema = z
  .string()
  .refine((value) => Object.hasOwn(PRODUCT_KINDS, value), "Choose what the product is.");

/** The kind a unit belongs to, for filling the purchase form in from a good. Empty for an unknown unit. */
export function kindForUnit(unit: string): string {
  const kinds = Object.keys(PRODUCT_KINDS) as ProductKind[];
  return kinds.find((kind) => (PRODUCT_KINDS[kind].units as readonly string[]).includes(unit)) ?? "";
}

/** The units a good of this kind is counted in. Empty when no kind has been chosen yet. */
export function unitsForKind(kind: string): readonly string[] {
  return Object.hasOwn(PRODUCT_KINDS, kind) ? PRODUCT_KINDS[kind as ProductKind].units : [];
}

/** A unit must be one of UNITS. Empty means nothing has been chosen yet. */
export const unitSchema = z
  .string()
  .refine((value) => (UNITS as readonly string[]).includes(value), "Choose a unit.");

/**
 * The units a good may be sold in, by the base unit its stock is kept in. Stock is kept in one unit,
 * but the same goods can be counted either way: 1 ton = 1000 kgs, 1 dozen = 12 pieces.
 */
const UNITS_BY_BASE: Record<string, readonly string[]> = {
  pieces: ["pieces", "dozens"],
  // Stock bought by the box before box sizes were recorded. It is counted in whole boxes.
  boxes: ["boxes"],
  kgs: ["kgs", "tons"],
  liters: ["liters"],
};

/**
 * The units one good can be sold in. Boxes are offered only once the shop has said how many pieces a
 * box holds, since until then a box is not a quantity. Empty when no good has been chosen yet.
 */
export function unitsForGood(good: { unit: string; piecesPerBox: number | null } | undefined): readonly string[] {
  if (!good?.unit) return [];
  const units = UNITS_BY_BASE[good.unit] ?? [good.unit];
  return good.unit === "pieces" && good.piecesPerBox ? [...units, "boxes"] : units;
}
