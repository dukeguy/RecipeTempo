import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { Dialog, DialogContent } from "./ui/Dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/Tabs";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import { FileDropzone } from "./ui/FileDropzone";
import { useImportRecipeFromUrl, isImportError } from "../lib/useImportRecipeFromUrl";
import type { Recipe } from "../lib/recipeTypes";
import styles from "./ImportRecipeDialog.module.css";

interface ImportRecipeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (recipes: Recipe[]) => void;
}

function looksLikeRecipe(value: unknown): value is Recipe {
  return !!value && typeof value === "object" && "steps" in value;
}

export function ImportRecipeDialog({
  open,
  onOpenChange,
  onImport,
}: ImportRecipeDialogProps) {
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const { mutateAsync, isPending } = useImportRecipeFromUrl();

  const handleUrlImport = async () => {
    setUrlError(null);
    if (!url.trim()) {
      setUrlError("Enter a recipe URL first.");
      return;
    }
    try {
      const result = await mutateAsync(url.trim());
      if (isImportError(result)) {
        setUrlError(result.error);
        return;
      }
      onImport([result.recipe]);
      setUrl("");
      onOpenChange(false);
    } catch {
      setUrlError("Couldn't reach that site. Check the URL and try again.");
    }
  };

  const handleFile = async (file: File) => {
    setFileError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      // A single recipe's export is one object; "Export all" produces an
      // array of every recipe - accept either, and import every valid
      // recipe found rather than just the first one.
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      const recipes = candidates.filter(looksLikeRecipe);
      if (recipes.length === 0) {
        setFileError("That file doesn't look like a RecipeTempo export.");
        return;
      }
      onImport(recipes);
      onOpenChange(false);
    } catch {
      setFileError("Couldn't read that file as JSON.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Import Recipe(s)">
        <Tabs defaultValue="url">
          <TabsList>
            <TabsTrigger value="url">From a URL</TabsTrigger>
            <TabsTrigger value="file">From a file</TabsTrigger>
          </TabsList>
          <TabsContent value="url">
            <div className={styles.urlRow}>
              <Link2 size={16} className={styles.urlIcon} />
              <Input
                placeholder="https://www.bbcgoodfood.com/recipes/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleUrlImport();
                }}
              />
            </div>
            {urlError && <p className={styles.error}>{urlError}</p>}
            <Button
              type="button"
              className={styles.submitButton}
              disabled={isPending}
              onClick={() => void handleUrlImport()}
            >
              {isPending ? <Loader2 size={14} className={styles.spin} /> : null}
              {isPending ? "Fetching recipe..." : "Import from URL"}
            </Button>
          </TabsContent>
          <TabsContent value="file">
            <p className={styles.helpText}>
              Import one recipe's .json file, or a full "Export all" file - every
              recipe it contains will be added at once.
            </p>
            <FileDropzone
              accept="application/json"
              label="Drop one or more RecipeTempo .json exports here, or click to browse"
              onFile={(file) => void handleFile(file)}
            />
            {fileError && <p className={styles.error}>{fileError}</p>}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
