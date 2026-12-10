import type { Recipe } from "./recipeTypes";
import { downloadJson } from "./downloadJson";

/**
 * Shares a recipe as a .json file using the device's native share sheet
 * (e.g. AirDrop, Messages, WhatsApp, email) when the browser supports
 * sharing files. Falls back to a plain file download anywhere that isn't
 * supported (most desktop browsers).
 */
export async function shareRecipe(recipe: Recipe): Promise<void> {
  const filename = `${recipe.title || "recipe"}.json`;
  const json = JSON.stringify(recipe, null, 2);

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (nav.share) {
    const file = new File([json], filename, { type: "application/json" });
    const canShareFile = !nav.canShare || nav.canShare({ files: [file] });

    if (canShareFile) {
      try {
        await nav.share({
          files: [file],
          title: recipe.title || "Recipe",
          text: `${recipe.title || "A recipe"}, shared from RecipeTempo. Open RecipeTempo and use "Import recipe(s)" to add it.`,
        });
        return;
      } catch (error) {
        // The user cancelling the share sheet isn't a failure - just stop.
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        // Any other failure (e.g. the browser claims support but rejects the
        // call) falls through to a plain download below.
      }
    }
  }

  downloadJson(filename, recipe);
}
