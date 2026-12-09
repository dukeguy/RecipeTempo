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
  onImport: (recipe: Recipe) => void;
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
      onImport(result.recipe);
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
      const recipe = Array.isArray(parsed) ? parsed[0] : parsed;
      if (!recipe || typeof recipe !== "object" || !("steps" in recipe)) {
        setFileError("That file doesn't look like a RecipeTempo export.");
        return;
      }
      onImport(recipe as Recipe);
      onOpenChange(false);
    } catch {
      setFileError("Couldn't read that file as JSON.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Import a recipe">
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
            <FileDropzone
              accept="application/json"
              label="Drop a RecipeTempo .json export here, or click to browse"
              onFile={(file) => void handleFile(file)}
            />
            {fileError && <p className={styles.error}>{fileError}</p>}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
