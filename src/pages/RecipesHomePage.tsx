import { useMemo, useState } from "react";
import { Search, Upload, Download } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import {
  DIFFICULTY_OPTIONS,
  MEAL_TYPE_OPTIONS,
  FREE_FROM_OPTIONS,
  type FreeFromTag,
} from "../lib/recipeTypes";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Button } from "../components/ui/Button";
import { Logo } from "../components/Logo";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/ToggleGroup";
import { RecipeCard } from "../components/RecipeCard";
import { ImportRecipeDialog } from "../components/ImportRecipeDialog";
import { downloadJson } from "../lib/downloadJson";
import styles from "./RecipesHomePage.module.css";

export function RecipesHomePage({ store }: { store: RecipeStore }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "favourites">("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [mealTypeFilter, setMealTypeFilter] = useState("all");
  const [cuisineFilter, setCuisineFilter] = useState("all");
  const [freeFromFilter, setFreeFromFilter] = useState<FreeFromTag | "all">("all");
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [veganOnly, setVeganOnly] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const cuisineOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const recipe of store.recipes) {
      const cuisine = recipe.cuisine?.trim();
      if (cuisine) seen.add(cuisine);
    }
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  }, [store.recipes]);

  const filteredRecipes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return store.recipes.filter((recipe) => {
      if (filter === "favourites" && !recipe.isFavourite) return false;
      if (difficultyFilter !== "all" && recipe.difficulty !== difficultyFilter) return false;
      if (mealTypeFilter !== "all" && recipe.mealType !== mealTypeFilter) return false;
      if (cuisineFilter !== "all" && recipe.cuisine !== cuisineFilter) return false;
      if (freeFromFilter !== "all" && !recipe.freeFrom.includes(freeFromFilter)) return false;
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
    difficultyFilter,
    mealTypeFilter,
    cuisineFilter,
    freeFromFilter,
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
        </div>
      </header>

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
        <Select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
          <option value="all">Any difficulty</option>
          {DIFFICULTY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Select value={mealTypeFilter} onChange={(e) => setMealTypeFilter(e.target.value)}>
          <option value="all">Any meal type</option>
          {MEAL_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Select value={cuisineFilter} onChange={(e) => setCuisineFilter(e.target.value)}>
          <option value="all">Any cuisine</option>
          {cuisineOptions.map((cuisine) => (
            <option key={cuisine} value={cuisine}>
              {cuisine}
            </option>
          ))}
        </Select>
        <Select
          value={freeFromFilter}
          onChange={(e) => setFreeFromFilter(e.target.value as FreeFromTag | "all")}
        >
          <option value="all">Any free-from</option>
          {FREE_FROM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}-free
            </option>
          ))}
        </Select>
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
    </div>
  );
}
