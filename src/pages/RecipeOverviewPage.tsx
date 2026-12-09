import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Link2, Pencil, Check, Play, Download, Trash2, Minus, Plus } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import {
  emptyRecipe,
  generateLocalId,
  recipeTotalMinutes,
  formatMinutes,
} from "../lib/recipeTypes";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { IngredientEditor } from "../components/IngredientEditor";
import { TimelineEditor } from "../components/TimelineEditor";
import { downloadJson } from "../lib/downloadJson";
import styles from "./RecipeOverviewPage.module.css";

export function RecipeOverviewPage({ store }: { store: RecipeStore }) {
  const { recipeId } = useParams();
  const navigate = useNavigate();

  const recipe = useMemo(
    () => store.recipes.find((r) => r.id === recipeId),
    [store.recipes, recipeId]
  );

  const [isEditingSource, setIsEditingSource] = useState(false);

  useEffect(() => {
    if (!recipe && recipeId) {
      const fresh = { ...emptyRecipe(), id: recipeId };
      store.upsertRecipe(fresh);
    }
  }, [recipe, recipeId, store]);

  if (!recipe) {
    return <div className={styles.page}>Loading...</div>;
  }

  const handleTitleChange = (value: string) => {
    store.upsertRecipe({ ...recipe, title: value, updatedAt: new Date().toISOString() });
  };

  const handleSourceUrlChange = (value: string) => {
    const trimmed = value.trim();
    store.upsertRecipe({
      ...recipe,
      sourceUrl: trimmed || null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleServingsChange = (value: string) => {
    store.upsertRecipe({ ...recipe, servings: value, updatedAt: new Date().toISOString() });
  };

  const MIN_LANES = 1;
  const MAX_LANES = 6;

  const handleAddLane = () => {
    store.upsertRecipe({
      ...recipe,
      laneCount: Math.min(recipe.laneCount + 1, MAX_LANES),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRemoveLane = () => {
    const nextCount = Math.max(MIN_LANES, recipe.laneCount - 1);
    if (nextCount === recipe.laneCount) return;
    const hasStepsInRemovedLane = recipe.steps.some((step) => step.lane >= nextCount);
    if (hasStepsInRemovedLane) {
      window.alert(
        "Move or delete the steps in the last lane before removing it."
      );
      return;
    }
    store.upsertRecipe({ ...recipe, laneCount: nextCount, updatedAt: new Date().toISOString() });
  };

  const totalMinutes = recipeTotalMinutes(recipe);
  const laneCount = recipe.laneCount;

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link to="/recipes" className={styles.backLink}>
          <ArrowLeft size={16} />
          Back
        </Link>
        <div className={styles.topBarActions}>
          <Button
            variant="outline"
            onClick={() => downloadJson(`${recipe.title || "recipe"}.json`, recipe)}
          >
            <Download size={15} />
            Export
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (confirm("Delete this recipe?")) {
                store.deleteRecipe(recipe.id);
                navigate("/recipes");
              }
            }}
          >
            <Trash2 size={15} />
            Delete
          </Button>
          <Button onClick={() => navigate(`/recipes/${recipe.id}/live`)}>
            <Play size={15} />
            Start cooking
          </Button>
        </div>
      </div>

      <div className={styles.titleBlock}>
        <Input
          className={styles.titleInput}
          value={recipe.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Recipe name"
        />
        <div className={styles.sourceRow}>
          <Link2 size={13} className={styles.sourceIcon} />
          {recipe.sourceUrl && !isEditingSource ? (
            <a
              className={styles.sourceLink}
              href={recipe.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {recipe.sourceUrl}
            </a>
          ) : (
            <Input
              className={styles.sourceInput}
              autoFocus={isEditingSource}
              value={recipe.sourceUrl ?? ""}
              onChange={(e) => handleSourceUrlChange(e.target.value)}
              onBlur={() => {
                if (recipe.sourceUrl) setIsEditingSource(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && recipe.sourceUrl) setIsEditingSource(false);
              }}
              placeholder="Add the original source URL (optional)"
            />
          )}
          {recipe.sourceUrl && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={isEditingSource ? "Done editing source URL" : "Edit source URL"}
              onClick={() => setIsEditingSource((prev) => !prev)}
            >
              {isEditingSource ? <Check size={14} /> : <Pencil size={14} />}
            </Button>
          )}
        </div>
        <div className={styles.metaRow}>
          <label className={styles.metaField}>
            Servings
            <Input
              value={recipe.servings}
              onChange={(e) => handleServingsChange(e.target.value)}
              placeholder="4"
            />
          </label>
          <span className={styles.totalTime}>{formatMinutes(totalMinutes)} total</span>
        </div>
      </div>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Ingredients</h2>
        <IngredientEditor
          ingredients={recipe.ingredients}
          editable
          onChange={(ingredients) =>
            store.upsertRecipe({ ...recipe, ingredients, updatedAt: new Date().toISOString() })
          }
        />
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Timeline</h2>
          <div className={styles.laneControls}>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Remove a lane"
              disabled={recipe.laneCount <= MIN_LANES}
              onClick={handleRemoveLane}
            >
              <Minus size={14} />
            </Button>
            <span className={styles.laneCount}>
              {recipe.laneCount} lane{recipe.laneCount === 1 ? "" : "s"}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Add a lane"
              disabled={recipe.laneCount >= MAX_LANES}
              onClick={handleAddLane}
            >
              <Plus size={14} />
            </Button>
          </div>
        </div>
        <TimelineEditor
          steps={recipe.steps}
          laneCount={laneCount}
          editable
          onChangeSteps={(updates) =>
            store.upsertRecipe({
              ...recipe,
              steps: recipe.steps.map((s) => {
                const update = updates.find((u) => u.id === s.id);
                return update ? { ...s, ...update } : s;
              }),
              updatedAt: new Date().toISOString(),
            })
          }
          onAddStep={(lane) =>
            store.upsertRecipe({
              ...recipe,
              steps: [
                ...recipe.steps,
                {
                  id: generateLocalId("step"),
                  lane,
                  startMinutes: totalMinutes,
                  durationMinutes: 5,
                  title: "New step",
                  instructions: "",
                },
              ],
              updatedAt: new Date().toISOString(),
            })
          }
          onDeleteStep={(stepId) =>
            store.upsertRecipe({
              ...recipe,
              steps: recipe.steps.filter((s) => s.id !== stepId),
              updatedAt: new Date().toISOString(),
            })
          }
        />
      </section>

      {recipe.steps.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Edit step details</h2>
          <div className={styles.stepList}>
            {[...recipe.steps]
              .sort((a, b) => a.startMinutes - b.startMinutes)
              .map((step) => (
                <div key={step.id} className={styles.stepRow}>
                  <Input
                    value={step.title}
                    onChange={(e) =>
                      store.upsertRecipe({
                        ...recipe,
                        steps: recipe.steps.map((s) =>
                          s.id === step.id ? { ...s, title: e.target.value } : s
                        ),
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    placeholder="Step title"
                  />
                  <Input
                    value={step.instructions}
                    onChange={(e) =>
                      store.upsertRecipe({
                        ...recipe,
                        steps: recipe.steps.map((s) =>
                          s.id === step.id ? { ...s, instructions: e.target.value } : s
                        ),
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    placeholder="Instructions"
                  />
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
