import { useCallback, useEffect, useState } from "react";
import { sampleRecipes } from "./sampleRecipes";
import type { Recipe } from "./recipeTypes";

const STORAGE_KEY = "recipetempo.recipes.v1";

function loadFromStorage(): Recipe[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return sampleRecipes;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return sampleRecipes;
    return parsed as Recipe[];
  } catch {
    return sampleRecipes;
  }
}

function saveToStorage(recipes: Recipe[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
  } catch {
    // Storage can fail (quota, private mode); fail silently.
  }
}

export type RecipeStore = ReturnType<typeof useRecipeStore>;

export function useRecipeStore() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setRecipes(loadFromStorage());
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    saveToStorage(recipes);
  }, [recipes, isHydrated]);

  const upsertRecipe = useCallback((recipe: Recipe) => {
    setRecipes((prev) => {
      const index = prev.findIndex((r) => r.id === recipe.id);
      if (index === -1) return [...prev, recipe];
      const next = [...prev];
      next[index] = recipe;
      return next;
    });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    setRecipes((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const toggleFavourite = useCallback((id: string) => {
    setRecipes((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, isFavourite: !r.isFavourite, updatedAt: new Date().toISOString() }
          : r
      )
    );
  }, []);

  const importRecipeFromJson = useCallback((data: unknown) => {
    const recipesToImport: Recipe[] = Array.isArray(data)
      ? (data as Recipe[])
      : [data as Recipe];
    setRecipes((prev) => {
      const next = [...prev];
      for (const incoming of recipesToImport) {
        if (!incoming || typeof incoming !== "object" || !("id" in incoming)) continue;
        const index = next.findIndex((r) => r.id === incoming.id);
        if (index === -1) next.push(incoming);
        else next[index] = incoming;
      }
      return next;
    });
  }, []);

  const setAllRecipes = useCallback((next: Recipe[]) => {
    setRecipes(next);
  }, []);

  return {
    recipes,
    isHydrated,
    upsertRecipe,
    deleteRecipe,
    toggleFavourite,
    importRecipeFromJson,
    setAllRecipes,
  };
}
