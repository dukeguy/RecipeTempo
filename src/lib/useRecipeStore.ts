import { useCallback, useEffect, useRef, useState } from "react";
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

const SAVE_DEBOUNCE_MS = 400;

export function useRecipeStore() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const recipesRef = useRef<Recipe[]>(recipes);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setRecipes(loadFromStorage());
    setIsHydrated(true);
  }, []);

  // Keep a ref in sync so flush-on-exit always sees the latest recipes,
  // even from inside an effect/listener closed over an earlier render.
  useEffect(() => {
    recipesRef.current = recipes;
  }, [recipes]);

  // Debounce localStorage writes: a drag or resize in the timeline can
  // trigger many rapid state updates per second, and a synchronous
  // localStorage.setItem on every one of them is what made dragging feel
  // slow. Writing at most once per SAVE_DEBOUNCE_MS keeps the UI smooth
  // while still saving promptly after the user stops interacting.
  useEffect(() => {
    if (!isHydrated) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveToStorage(recipesRef.current);
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [recipes, isHydrated]);

  // Make sure a pending debounced save isn't lost if the tab is closed or
  // navigated away from right after an edit.
  useEffect(() => {
    const flush = () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
      saveToStorage(recipesRef.current);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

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
