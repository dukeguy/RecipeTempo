import type { Ingredient } from "./recipeTypes";

// Parses a quantity string into a number, for the shapes recipes actually
// use: a plain number ("2", "1.5"), a simple fraction ("1/2"), or a mixed
// number ("1 1/2"). Anything else - blank, a range like "2-3", free text
// like "a pinch" or "to taste" - returns null, since there's no safe way to
// scale or convert those; callers leave the original text untouched.
export function parseQuantity(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const [, whole, num, den] = mixedMatch;
    const denominator = Number(den);
    if (!denominator) return null;
    return Number(whole) + Number(num) / denominator;
  }

  const fractionMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fractionMatch) {
    const [, num, den] = fractionMatch;
    const denominator = Number(den);
    if (!denominator) return null;
    return Number(num) / denominator;
  }

  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);

  return null;
}

const NICE_FRACTIONS: { value: number; label: string }[] = [
  { value: 1 / 4, label: "1/4" },
  { value: 1 / 3, label: "1/3" },
  { value: 1 / 2, label: "1/2" },
  { value: 2 / 3, label: "2/3" },
  { value: 3 / 4, label: "3/4" },
];

const FRACTION_EPSILON = 0.02;

// The inverse of parseQuantity: turns a number back into a string that
// reads naturally in a recipe, preferring a whole number or a common
// fraction ("1 1/2") over an ugly decimal where the two are close enough
// that the difference is just floating-point/conversion noise.
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";

  const whole = Math.floor(value);
  const fraction = value - whole;

  if (fraction < FRACTION_EPSILON || fraction > 1 - FRACTION_EPSILON) {
    return String(Math.round(value));
  }

  for (const { value: fractionValue, label } of NICE_FRACTIONS) {
    if (Math.abs(fraction - fractionValue) < FRACTION_EPSILON) {
      return whole > 0 ? `${whole} ${label}` : label;
    }
  }

  // No clean fraction match - round to 2 decimal places and trim any
  // trailing zero (1.50 -> 1.5, 2.00 -> 2).
  return String(Math.round(value * 100) / 100);
}

// Scales every ingredient whose quantity can be parsed as a number by
// `factor`, leaving anything unparseable (ranges, "to taste", blanks) as it
// was - used when the serving size changes.
export function scaleIngredients(ingredients: Ingredient[], factor: number): Ingredient[] {
  if (!Number.isFinite(factor) || factor <= 0) return ingredients;
  return ingredients.map((ingredient) => {
    const numeric = parseQuantity(ingredient.quantity);
    if (numeric === null) return ingredient;
    return { ...ingredient, quantity: formatQuantity(numeric * factor) };
  });
}
