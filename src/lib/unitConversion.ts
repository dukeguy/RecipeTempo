import type { Ingredient, UnitSystem } from "./recipeTypes";
import { parseQuantity, formatQuantity } from "./quantity";

// Common spellings/plurals mapped down to one canonical unit key. Anything
// not listed here (ingredient counts, "cloves", "Cans", blank units, etc.)
// is left exactly as it is - this only touches the usual weight/volume
// units a recipe would actually convert between.
const UNIT_ALIASES: Record<string, string> = {
  g: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  millilitre: "ml",
  millilitres: "ml",
  milliliter: "ml",
  milliliters: "ml",
  l: "l",
  litre: "l",
  litres: "l",
  liter: "l",
  liters: "l",
  oz: "oz",
  ounce: "oz",
  ounces: "oz",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  pounds: "lb",
  cup: "cup",
  cups: "cup",
  "fl oz": "fl oz",
  "fl. oz": "fl oz",
  floz: "fl oz",
  "fluid ounce": "fl oz",
  "fluid ounces": "fl oz",
};

interface ConversionRule {
  unit: string;
  factor: number;
}

// Metric unit -> its US equivalent and the multiplier to get there.
const METRIC_TO_US: Record<string, ConversionRule> = {
  g: { unit: "oz", factor: 1 / 28.35 },
  kg: { unit: "lb", factor: 2.20462 },
  ml: { unit: "fl oz", factor: 1 / 29.57 },
  l: { unit: "fl oz", factor: 1000 / 29.57 },
};

// US unit -> its metric equivalent and the multiplier to get there.
const US_TO_METRIC: Record<string, ConversionRule> = {
  oz: { unit: "g", factor: 28.35 },
  lb: { unit: "kg", factor: 1 / 2.20462 },
  "fl oz": { unit: "ml", factor: 29.57 },
  cup: { unit: "ml", factor: 240 },
};

// tsp/tbsp are used the same way in both systems, so they're deliberately
// left out of both tables - they pass through unchanged.

function normalizeUnit(unit: string): string {
  const trimmed = unit.trim().toLowerCase();
  return UNIT_ALIASES[trimmed] ?? trimmed;
}

// Converts one ingredient's quantity + unit to the target system. Returns
// the original quantity/unit unchanged whenever the unit isn't recognized,
// or the quantity isn't a plain number/fraction we can safely scale.
export function convertIngredientUnit(
  quantity: string,
  unit: string,
  targetSystem: UnitSystem
): { quantity: string; unit: string } {
  const table = targetSystem === "us" ? METRIC_TO_US : US_TO_METRIC;
  const rule = table[normalizeUnit(unit)];
  if (!rule) return { quantity, unit };

  const numeric = parseQuantity(quantity);
  if (numeric === null) return { quantity, unit };

  return { quantity: formatQuantity(numeric * rule.factor), unit: rule.unit };
}

export function convertIngredientsUnits(
  ingredients: Ingredient[],
  targetSystem: UnitSystem
): Ingredient[] {
  return ingredients.map((ingredient) => ({
    ...ingredient,
    ...convertIngredientUnit(ingredient.quantity, ingredient.unit, targetSystem),
  }));
}
