import { useMemo, useState } from "react";
import { Search, Upload, Download } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/ToggleGroup";
import { RecipeCard } from "../components/RecipeCard";
import { ImportRecipeDialog } from "../components/ImportRecipeDialog";
import { downloadJson } from "../lib/downloadJson";
import styles from "./RecipesHomePage.module.css";

export function RecipesHomePage({ store }: { store: RecipeStore }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "favourites">("all");
  const [importOpen, setImportOpen] = useState(false);

  const filteredRecipes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return store.recipes.filter((recipe) => {
      if (filter === "favourites" && !recipe.isFavourite) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        recipe.title,
        ...recipe.ingredients.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [store.recipes, query, filter]);

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div>
          <h1 className={styles.heading}>RecipeTempo</h1>
          <p className={styles.subheading}>Your recipes, at your own pace.</p>
        </div>
        <div className={styles.topBarActions}>
          <Button variant="outline" onClick={() => downloadJson("recipetempo-export.json", store.recipes)}>
            <Download size={15} />
            Export all
          </Button>
          <Button onClick={() => setImportOpen(true)}>
            <Upload size={15} />
            Import recipe
          </Button>
        </div>
      </header>

      <div className={styles.filterRow}>
        <div className={styles.searchBox}>
          <Search size={16} className={styles.searchIcon} />
          <Input
            placeholder="Search recipes or ingredients..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ToggleGroup value={filter} onValueChange={(value) => setFilter(value as "all" | "favourites")}>
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          <ToggleGroupItem value="favourites">Favourites</ToggleGroupItem>
        </ToggleGroup>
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
        onImport={(recipe) => store.upsertRecipe(recipe)}
      />
    </div>
  );
}
