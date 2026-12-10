export interface Ingredient {
  id: string;
  name: string;
  quantity: string;
  unit: string;
}

export type Difficulty = "easy" | "medium" | "hard" | "impossible";

export const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
  { value: "impossible", label: "Impossible" },
];

export type MealType = "breakfast" | "lunch" | "dinner" | "snack" | "starter" | "dessert";

export const MEAL_TYPE_OPTIONS: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
  { value: "starter", label: "Starter" },
  { value: "dessert", label: "Dessert" },
];

export type FreeFromTag =
  | "gluten"
  | "dairy"
  | "egg"
  | "nuts"
  | "peanuts"
  | "soy"
  | "fish"
  | "shellfish"
  | "sesame";

export const FREE_FROM_OPTIONS: { value: FreeFromTag; label: string }[] = [
  { value: "gluten", label: "Gluten" },
  { value: "dairy", label: "Dairy" },
  { value: "egg", label: "Egg" },
  { value: "nuts", label: "Nuts" },
  { value: "peanuts", label: "Peanuts" },
  { value: "soy", label: "Soy" },
  { value: "fish", label: "Fish" },
  { value: "shellfish", label: "Shellfish" },
  { value: "sesame", label: "Sesame" },
];

export type UnitSystem = "metric" | "us";

export const UNIT_SYSTEM_OPTIONS: { value: UnitSystem; label: string }[] = [
  { value: "metric", label: "Metric" },
  { value: "us", label: "US" },
];

export interface RecipeStep {
  id: string;
  lane: number;
  startMinutes: number;
  durationMinutes: number;
  title: string;
  instructions: string;
}

// A partial change to one step, keyed by id. Used when a single drag
// gesture needs to update several steps at once (e.g. moving one step
// also pushes others in the same lane out of its way) so the parent can
// apply them all in a single, atomic state update.
export type RecipeStepUpdate = Partial<Omit<RecipeStep, "id">> & { id: string };

export interface Recipe {
  id: string;
  title: string;
  sourceUrl: string | null;
  servings: string;
  laneCount: number;
  isFavourite: boolean;
  difficulty: Difficulty | null;
  mealType: MealType | null;
  cuisine: string;
  isVegetarian: boolean;
  isVegan: boolean;
  freeFrom: FreeFromTag[];
  units: UnitSystem;
  ingredients: Ingredient[];
  steps: RecipeStep[];
  createdAt: string;
  updatedAt: string;
}

export function generateLocalId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${random}`;
}

export function recipeTotalMinutes(recipe: Pick<Recipe, "steps">): number {
  if (recipe.steps.length === 0) return 0;
  return Math.max(
    ...recipe.steps.map((step) => step.startMinutes + step.durationMinutes)
  );
}

export function formatMinutes(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "0 min";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} hr`;
  return `${hours} hr ${minutes} min`;
}

export function effectiveLaneCount(
  recipe: Pick<Recipe, "laneCount" | "steps">
): number {
  if (recipe.steps.length === 0) return Math.min(recipe.laneCount, 2) || 1;
  const highestUsedLane = Math.max(...recipe.steps.map((s) => s.lane));
  return Math.min(recipe.laneCount, highestUsedLane + 1);
}

export function emptyRecipe(): Recipe {
  const now = new Date().toISOString();
  return {
    id: generateLocalId("recipe"),
    title: "",
    sourceUrl: null,
    servings: "",
    laneCount: 2,
    isFavourite: false,
    difficulty: null,
    mealType: null,
    cuisine: "",
    isVegetarian: false,
    isVegan: false,
    freeFrom: [],
    units: "metric",
    ingredients: [],
    steps: [],
    createdAt: now,
    updatedAt: now,
  };
}
