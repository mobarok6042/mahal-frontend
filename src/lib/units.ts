import { z } from "zod";

/**
 * Units a purchase or sale can use. The API keeps stock in a base unit and converts (1 ton = 1000 kgs,
 * 1 dozen = 12 pieces), so goods bought in tons can be sold in kgs. Must match the API's unit list.
 */
export const UNITS = ["pieces", "dozens", "kgs", "tons", "liters"] as const;

export const UNIT_OPTIONS = UNITS.map((unit) => ({ value: unit, label: unit }));

/** Shown under the product fields so people know how units are counted. */
export const UNIT_NOTE = "Stock is counted in kgs, pieces or liters. 1 ton = 1000 kgs, 1 dozen = 12 pieces.";

/** A unit must be one of UNITS. Empty means nothing has been chosen yet. */
export const unitSchema = z
  .string()
  .refine((value) => (UNITS as readonly string[]).includes(value), "Choose a unit.");
