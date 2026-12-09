import { useState, useCallback } from "react";
import type { Recipe } from "./recipeTypes";

interface ImportSuccess {
  recipe: Recipe;
}
interface ImportFailure {
  error: string;
}
type ImportResult = ImportSuccess | ImportFailure;

export function isImportError(result: ImportResult): result is ImportFailure {
  return "error" in result;
}

async function postImportUrl(url: string): Promise<ImportResult> {
  const response = await fetch("/api/import-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const data = (await response.json()) as ImportResult;
  return data;
}

export function useImportRecipeFromUrl() {
  const [isPending, setIsPending] = useState(false);
  const [data, setData] = useState<ImportResult | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const mutateAsync = useCallback(async (url: string) => {
    setIsPending(true);
    setError(null);
    try {
      const result = await postImportUrl(url);
      setData(result);
      return result;
    } catch (err) {
      const asError = err instanceof Error ? err : new Error("Import failed");
      setError(asError);
      throw asError;
    } finally {
      setIsPending(false);
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setIsPending(false);
  }, []);

  return { mutateAsync, isPending, data, error, reset };
}
