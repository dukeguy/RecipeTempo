import { useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Search, Upload, Download, Plus, HelpCircle } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import {
  DIFFICULTY_OPTIONS,
  MEAL_TYPE_OPTIONS,
  FREE_FROM_OPTIONS,
  generateLocalId,
} from "../lib/recipeTypes";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { Logo } from "../components/Logo";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/ToggleGroup";
import { MultiSelectFilter } from "../components/MultiSelectFilter";
import { RecipeCard } from "../components/RecipeCard";
import { ImportRecipeDialog } from "../components/ImportRecipeDialog";
import { InstallAppBanner } from "../components/InstallAppBanner";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import { downloadJson } from "../lib/downloadJson";
import styles from "./RecipesHomePage.module.css";

// Separate from the recipes themselves, so clearing/importing recipes never
// resets this - it's purely "has this device looked at the FAQ yet".
const FAQ_NUDGE_SEEN_KEY = "recipetempo.faqNudgeSeen.v1";
// Same pattern, for the first-visit welcome popup.
const WELCOME_MODAL_SEEN_KEY = "recipetempo.welcomeModalSeen.v1";

export function RecipesHomePage({ store }: { store: RecipeStore }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "favourites">("all");
  // Each of these holds zero or more selected values - a recipe matches a
  // filter if it matches ANY of the selected values in that filter (OR
  // within a filter), and all non-empty filters must match (AND across
  // filters), same as the search box and checkboxes alongside them.
  const [difficultyFilters, setDifficultyFilters] = useState<string[]>([]);
  const [mealTypeFilters, setMealTypeFilters] = useState<string[]>([]);
  const [cuisineFilters, setCuisineFilters] = useState<string[]>([]);
  const [freeFromFilters, setFreeFromFilters] = useState<string[]>([]);
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [veganOnly, setVeganOnly] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  // Nudges a first-time visitor toward the FAQ - stays on every reload
  // until they actually open it once, then never shows again on this device.
  const [showFaqNudge, setShowFaqNudge] = useState(() => {
    try {
      return window.localStorage.getItem(FAQ_NUDGE_SEEN_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const dismissFaqNudge = () => {
    try {
      window.localStorage.setItem(FAQ_NUDGE_SEEN_KEY, "1");
    } catch {
      // Ignore - worst case the nudge reappears next visit.
    }
    setShowFaqNudge(false);
  };

  // A much harder-to-miss, one-time nudge for first-time visitors - the
  // pulsing FAQ button alone is easy to skim past, so this puts the same
  // suggestion front and center before they start.
  const [showWelcomeModal, setShowWelcomeModal] = useState(() => {
    try {
      return window.localStorage.getItem(WELCOME_MODAL_SEEN_KEY) !== "1";
    } catch {
      return false;
    }
  });
  const dismissWelcomeModal = () => {
    try {
      window.localStorage.setItem(WELCOME_MODAL_SEEN_KEY, "1");
    } catch {
      // Ignore - worst case it reappears next visit.
    }
    setShowWelcomeModal(false);
  };

  const cuisineOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const recipe of store.recipes) {
      const cuisine = recipe.cuisine?.trim();
      if (cuisine) seen.add(cuisine);
    }
    return Array.from(seen)
      .sort((a, b) => a.localeCompare(b))
      .map((cuisine) => ({ value: cuisine, label: cuisine }));
  }, [store.recipes]);

  const filteredRecipes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return store.recipes.filter((recipe) => {
      if (filter === "favourites" && !recipe.isFavourite) return false;
      if (difficultyFilters.length > 0 && (!recipe.difficulty || !difficultyFilters.includes(recipe.difficulty))) {
        return false;
      }
      if (mealTypeFilters.length > 0 && (!recipe.mealType || !mealTypeFilters.includes(recipe.mealType))) {
        return false;
      }
      if (cuisineFilters.length > 0 && !cuisineFilters.includes(recipe.cuisine)) return false;
      // Unlike the other filters, "free from" is AND, not OR: ticking both
      // Gluten and Dairy means "free from gluten AND dairy," not "either" -
      // a recipe has to clear every ticked allergen, not just one of them.
      if (
        freeFromFilters.length > 0 &&
        !freeFromFilters.every((tag) => (recipe.freeFrom as string[]).includes(tag))
      ) {
        return false;
      }
      if (vegetarianOnly && !recipe.isVegetarian) return false;
      if (veganOnly && !recipe.isVegan) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        recipe.title,
        ...recipe.ingredients.map((i) => i.name),
        recipe.difficulty ?? "",
        recipe.mealType ?? "",
        recipe.cuisine ?? "",
        recipe.isVegetarian ? "vegetarian" : "",
        recipe.isVegan ? "vegan" : "",
        ...recipe.freeFrom.map((tag) => `${tag} free`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [
    store.recipes,
    query,
    filter,
    difficultyFilters,
    mealTypeFilters,
    cuisineFilters,
    freeFromFilters,
    vegetarianOnly,
    veganOnly,
  ]);

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <Logo size={40} />
          <div>
            <h1 className={styles.heading}>RecipeTempo</h1>
            <p className={styles.subheading}>Your recipes, at your pace.</p>
          </div>
        </div>
        <div className={styles.topBarActions}>
          <Button variant="outline" onClick={() => downloadJson("recipetempo-export.json", store.recipes)}>
            <Download size={15} />
            Export all
          </Button>
          <Button onClick={() => setImportOpen(true)}>
            <Upload size={15} />
            Import Recipe(s)
          </Button>
          <Button variant="outline" onClick={() => navigate(`/recipes/${generateLocalId("recipe")}`)}>
            <Plus size={15} />
            New recipe
          </Button>
          <Button
            variant="outline"
            asChild
            className={showFaqNudge ? styles.faqNudge : undefined}
          >
            <Link to="/faq" onClick={dismissFaqNudge}>
              <HelpCircle size={15} />
              FAQ
              {showFaqNudge && <span className={styles.faqNudgeDot} aria-hidden="true" />}
            </Link>
          </Button>
        </div>
      </header>

      <InstallAppBanner />

      <div className={styles.filterRow}>
        <div className={styles.searchBox}>
          <Search size={16} className={styles.searchIcon} />
          <Input
            placeholder="Search recipes, ingredients, cuisine..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ToggleGroup value={filter} onValueChange={(value) => setFilter(value as "all" | "favourites")}>
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          <ToggleGroupItem value="favourites">Favourites</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className={styles.advancedFilterRow}>
        <MultiSelectFilter
          label="Difficulty"
          options={DIFFICULTY_OPTIONS}
          selected={difficultyFilters}
          onChange={setDifficultyFilters}
        />
        <MultiSelectFilter
          label="Meal type"
          options={MEAL_TYPE_OPTIONS}
          selected={mealTypeFilters}
          onChange={setMealTypeFilters}
        />
        <MultiSelectFilter
          label="Cuisine"
          options={cuisineOptions}
          selected={cuisineFilters}
          onChange={setCuisineFilters}
        />
        <MultiSelectFilter
          label="Free from"
          options={FREE_FROM_OPTIONS.map((option) => ({ value: option.value, label: `${option.label}-free` }))}
          selected={freeFromFilters}
          onChange={setFreeFromFilters}
        />
        <label className={styles.checkboxField}>
          <input
            type="checkbox"
            checked={vegetarianOnly}
            onChange={(e) => setVegetarianOnly(e.target.checked)}
          />
          Vegetarian only
        </label>
        <label className={styles.checkboxField}>
          <input type="checkbox" checked={veganOnly} onChange={(e) => setVeganOnly(e.target.checked)} />
          Vegan only
        </label>
      </div>

      {filteredRecipes.length === 0 ? (
        <div className={styles.empty}>
          <p>No recipes match yet. Try importing one from a URL or a file.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {filteredRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onToggleFavourite={store.toggleFavourite}
            />
          ))}
        </div>
      )}

      <ImportRecipeDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={(recipes) => recipes.forEach((recipe) => store.upsertRecipe(recipe))}
      />

      <Dialog
        open={showWelcomeModal}
        onOpenChange={(open) => {
          if (!open) dismissWelcomeModal();
        }}
      >
        <DialogContent title="Welcome to RecipeTempo">
          <p className={styles.dialogBody}>
            We <strong>really, really</strong> suggest visiting the FAQ before getting started, then taking a look
            at some of the example recipes - between the two, they'll give you a much better idea of what this is
            all about than diving straight in will.
          </p>
          <div className={styles.dialogActions}>
            <Button
              variant="outline"
              onClick={() => {
                dismissWelcomeModal();
              }}
            >
              Maybe later
            </Button>
            <Button
              variant="solid"
              onClick={() => {
                dismissWelcomeModal();
                navigate("/faq");
              }}
            >
              Take me to the FAQ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
