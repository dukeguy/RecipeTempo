import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Link2, Pencil, Check, Play, Download, Share2, Trash2, Minus, Plus } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import {
  emptyRecipe,
  generateLocalId,
  recipeTotalMinutes,
  formatMinutes,
  isRecipeBlank,
  DIFFICULTY_OPTIONS,
  MEAL_TYPE_OPTIONS,
  FREE_FROM_OPTIONS,
  UNIT_SYSTEM_OPTIONS,
  type Difficulty,
  type MealType,
  type FreeFromTag,
  type UnitSystem,
  type Recipe,
} from "../lib/recipeTypes";
import { parseQuantity, scaleIngredients } from "../lib/quantity";
import { convertIngredientsUnits } from "../lib/unitConversion";
import { Input } from "../components/ui/Input";
import { Textarea } from "../components/ui/Textarea";
import { Select } from "../components/ui/Select";
import { Button } from "../components/ui/Button";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/ToggleGroup";
import { IngredientEditor } from "../components/IngredientEditor";
import { TimelineEditor } from "../components/TimelineEditor";
import { downloadJson } from "../lib/downloadJson";
import { shareRecipe } from "../lib/shareRecipe";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import styles from "./RecipeOverviewPage.module.css";

export function RecipeOverviewPage({ store }: { store: RecipeStore }) {
  const { recipeId } = useParams();
  const navigate = useNavigate();

  const recipe = useMemo(
    () => store.recipes.find((r) => r.id === recipeId),
    [store.recipes, recipeId]
  );

  // Opening a recipe lands you in a read-only view by default so you can't
  // bump a field by accident while just looking something up mid-cook -
  // "Edit" switches the whole page into the editable fields/controls below.
  // A brand-new blank recipe is the one exception: there's nothing to view
  // yet, so it opens straight into edit mode instead.
  const [isEditMode, setIsEditMode] = useState(false);
  const editModeInitializedForId = useRef<string | null>(null);

  useEffect(() => {
    if (!recipe) return;
    if (editModeInitializedForId.current === recipe.id) return;
    editModeInitializedForId.current = recipe.id;
    if (isRecipeBlank(recipe)) setIsEditMode(true);
  }, [recipe]);

  const [isEditingSource, setIsEditingSource] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [laneWarning, setLaneWarning] = useState<string | null>(null);
  // Local draft for the servings field, committed (and used to scale the
  // ingredient quantities) only on blur/Enter - not on every keystroke,
  // since scaling off a half-typed number on each key press would compound
  // into nonsense (e.g. typing "12" scales once for "1", then again,
  // relative to that already-scaled state, for "12").
  const [servingsDraft, setServingsDraft] = useState(recipe?.servings ?? "");

  useEffect(() => {
    if (recipe) setServingsDraft(recipe.servings);
  }, [recipe?.id]);

  useEffect(() => {
    if (!recipe && recipeId) {
      const fresh = { ...emptyRecipe(), id: recipeId };
      store.upsertRecipe(fresh);
    }
  }, [recipe, recipeId, store]);

  // Always points at the latest recipe/deleteRecipe without re-running the
  // unmount effect below on every edit - the ref is updated on every
  // render, but only read once, when the component actually goes away.
  const latestRef = useRef<{ recipe: Recipe | undefined; deleteRecipe: (id: string) => void }>({
    recipe,
    deleteRecipe: store.deleteRecipe,
  });
  latestRef.current = { recipe, deleteRecipe: store.deleteRecipe };

  useEffect(() => {
    return () => {
      // If someone opened a brand-new recipe and left without changing
      // anything, don't leave a blank card behind on the main page.
      const { recipe: current, deleteRecipe } = latestRef.current;
      if (current && isRecipeBlank(current)) {
        deleteRecipe(current.id);
      }
    };
  }, []);

  if (!recipe) {
    return <div className={styles.page}>Loading...</div>;
  }

  const handleTitleChange = (value: string) => {
    store.upsertRecipe({ ...recipe, title: value, updatedAt: new Date().toISOString() });
  };

  const handleDescriptionChange = (value: string) => {
    store.upsertRecipe({ ...recipe, description: value, updatedAt: new Date().toISOString() });
  };

  const handleSourceUrlChange = (value: string) => {
    const trimmed = value.trim();
    store.upsertRecipe({
      ...recipe,
      sourceUrl: trimmed || null,
      updatedAt: new Date().toISOString(),
    });
  };

  const commitServingsChange = () => {
    const trimmed = servingsDraft.trim();
    if (trimmed === recipe.servings) return;

    // If both the old and new serving counts are plain numbers, scale every
    // ingredient quantity by the same ratio - e.g. 4 -> 8 servings doubles
    // everything. Anything that can't be parsed as a number either side (a
    // blank servings field, "4-6", etc.) just updates the text as-is.
    const oldServings = parseQuantity(recipe.servings);
    const newServings = parseQuantity(trimmed);
    const ingredients =
      oldServings && newServings
        ? scaleIngredients(recipe.ingredients, newServings / oldServings)
        : recipe.ingredients;

    store.upsertRecipe({
      ...recipe,
      servings: trimmed,
      ingredients,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUnitsChange = (nextUnits: UnitSystem) => {
    if (nextUnits === recipe.units) return;
    store.upsertRecipe({
      ...recipe,
      units: nextUnits,
      ingredients: convertIngredientsUnits(recipe.ingredients, nextUnits),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDifficultyChange = (value: string) => {
    store.upsertRecipe({
      ...recipe,
      difficulty: (value || null) as Difficulty | null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleMealTypeChange = (value: string) => {
    store.upsertRecipe({
      ...recipe,
      mealType: (value || null) as MealType | null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCuisineChange = (value: string) => {
    store.upsertRecipe({ ...recipe, cuisine: value, updatedAt: new Date().toISOString() });
  };

  const handleVegetarianChange = (checked: boolean) => {
    store.upsertRecipe({
      ...recipe,
      isVegetarian: checked,
      // Vegan implies vegetarian - unchecking vegetarian while vegan is set
      // doesn't make sense, so clear vegan too in that case.
      isVegan: checked ? recipe.isVegan : false,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleFreeFromToggle = (tag: FreeFromTag, checked: boolean) => {
    store.upsertRecipe({
      ...recipe,
      freeFrom: checked
        ? [...recipe.freeFrom, tag]
        : recipe.freeFrom.filter((t) => t !== tag),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleVeganChange = (checked: boolean) => {
    store.upsertRecipe({
      ...recipe,
      isVegan: checked,
      isVegetarian: checked ? true : recipe.isVegetarian,
      updatedAt: new Date().toISOString(),
    });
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
      setLaneWarning("Move or delete the steps in the last lane before removing it.");
      return;
    }
    setLaneWarning(null);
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
            variant={isEditMode ? "solid" : "outline"}
            onClick={() => setIsEditMode((prev) => !prev)}
          >
            {isEditMode ? <Check size={15} /> : <Pencil size={15} />}
            {isEditMode ? "Done editing" : "Edit"}
          </Button>
          <Button variant="outline" onClick={() => shareRecipe(recipe)}>
            <Share2 size={15} />
            Share
          </Button>
          <Button
            variant="outline"
            onClick={() => downloadJson(`${recipe.title || "recipe"}.json`, recipe)}
          >
            <Download size={15} />
            Export
          </Button>
          <Button variant="outline" onClick={() => setIsDeleteDialogOpen(true)}>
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
        {isEditMode ? (
          <>
            <Input
              className={styles.titleInput}
              value={recipe.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Recipe name"
            />
            <Textarea
              className={styles.descriptionInput}
              value={recipe.description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              placeholder="Add a short description (optional)"
              rows={2}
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
                  className={styles.servingsInput}
                  value={servingsDraft}
                  onChange={(e) => setServingsDraft(e.target.value)}
                  onBlur={commitServingsChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  placeholder="4"
                />
              </label>
              <label className={styles.metaField}>
                Difficulty
                <Select
                  className={styles.metaSelect}
                  value={recipe.difficulty ?? ""}
                  onChange={(e) => handleDifficultyChange(e.target.value)}
                >
                  <option value="">Not set</option>
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className={styles.metaField}>
                Meal type
                <Select
                  className={styles.metaSelect}
                  value={recipe.mealType ?? ""}
                  onChange={(e) => handleMealTypeChange(e.target.value)}
                >
                  <option value="">Not set</option>
                  {MEAL_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className={styles.metaField}>
                Cuisine
                <Input
                  className={styles.cuisineInput}
                  value={recipe.cuisine ?? ""}
                  onChange={(e) => handleCuisineChange(e.target.value)}
                  placeholder="e.g. Italian"
                />
              </label>
              <span className={styles.totalTime}>{formatMinutes(totalMinutes)} total</span>
            </div>
            <div className={styles.dietRow}>
              <label className={styles.checkboxField}>
                <input
                  type="checkbox"
                  checked={!!recipe.isVegetarian}
                  onChange={(e) => handleVegetarianChange(e.target.checked)}
                />
                Vegetarian
              </label>
              <label className={styles.checkboxField}>
                <input
                  type="checkbox"
                  checked={!!recipe.isVegan}
                  onChange={(e) => handleVeganChange(e.target.checked)}
                />
                Vegan
              </label>
            </div>
            <div className={styles.freeFromRow}>
              <span className={styles.freeFromLabel}>Free from</span>
              {FREE_FROM_OPTIONS.map((option) => (
                <label key={option.value} className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    checked={recipe.freeFrom.includes(option.value)}
                    onChange={(e) => handleFreeFromToggle(option.value, e.target.checked)}
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <h1 className={styles.titleReadOnly}>{recipe.title || "Untitled recipe"}</h1>
            {recipe.description && (
              <p className={styles.descriptionReadOnly}>{recipe.description}</p>
            )}
            {recipe.sourceUrl && (
              <div className={styles.sourceRow}>
                <Link2 size={13} className={styles.sourceIcon} />
                <a
                  className={styles.sourceLink}
                  href={recipe.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {recipe.sourceUrl}
                </a>
              </div>
            )}
            <div className={styles.viewBadgeRow}>
              {recipe.servings && (
                <span className={styles.viewBadge}>
                  {recipe.servings} serving{recipe.servings === "1" ? "" : "s"}
                </span>
              )}
              {recipe.difficulty && (
                <span className={styles.viewBadge}>
                  {DIFFICULTY_OPTIONS.find((o) => o.value === recipe.difficulty)?.label}
                </span>
              )}
              {recipe.mealType && (
                <span className={styles.viewBadge}>
                  {MEAL_TYPE_OPTIONS.find((o) => o.value === recipe.mealType)?.label}
                </span>
              )}
              {recipe.cuisine && <span className={styles.viewBadge}>{recipe.cuisine}</span>}
              {recipe.isVegan ? (
                <span className={styles.viewBadge}>Vegan</span>
              ) : (
                recipe.isVegetarian && <span className={styles.viewBadge}>Vegetarian</span>
              )}
              {recipe.freeFrom.map((tag) => (
                <span key={tag} className={styles.viewBadge}>
                  {FREE_FROM_OPTIONS.find((o) => o.value === tag)?.label ?? tag}-free
                </span>
              ))}
              <span className={styles.totalTime}>{formatMinutes(totalMinutes)} total</span>
            </div>
          </>
        )}
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Ingredients</h2>
          {isEditMode && (
            <ToggleGroup
              value={recipe.units}
              onValueChange={(value) => handleUnitsChange(value as UnitSystem)}
            >
              {UNIT_SYSTEM_OPTIONS.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value}>
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        </div>
        <IngredientEditor
          ingredients={recipe.ingredients}
          editable={isEditMode}
          onChange={(ingredients) =>
            store.upsertRecipe({ ...recipe, ingredients, updatedAt: new Date().toISOString() })
          }
        />
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Timeline</h2>
          <div className={styles.laneControls}>
            {isEditMode && (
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
            )}
            <span className={styles.laneCount}>
              {recipe.laneCount} lane{recipe.laneCount === 1 ? "" : "s"}
            </span>
            {isEditMode && (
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
            )}
          </div>
        </div>
        {laneWarning && (
          <p className={styles.laneWarning} role="alert">
            {laneWarning}
          </p>
        )}
        <TimelineEditor
          steps={recipe.steps}
          laneCount={laneCount}
          editable={isEditMode}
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
          onAddStep={(lane) => {
            // Start the new step right after the last existing step in
            // THIS lane (where its "Add step" control sits), not after the
            // longest-running lane in the whole recipe.
            const laneSteps = recipe.steps.filter((s) => s.lane === lane);
            const laneEndMinutes =
              laneSteps.length === 0
                ? 0
                : Math.max(...laneSteps.map((s) => s.startMinutes + s.durationMinutes));
            store.upsertRecipe({
              ...recipe,
              steps: [
                ...recipe.steps,
                {
                  id: generateLocalId("step"),
                  lane,
                  startMinutes: laneEndMinutes,
                  durationMinutes: 5,
                  title: "New step",
                  instructions: "",
                },
              ],
              updatedAt: new Date().toISOString(),
            });
          }}
          onDeleteStep={(stepId) =>
            store.upsertRecipe({
              ...recipe,
              steps: recipe.steps.filter((s) => s.id !== stepId),
              updatedAt: new Date().toISOString(),
            })
          }
        />
      </section>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent title="Delete this recipe?">
          <p className={styles.dialogBody}>
            This can't be undone. "{recipe.title || "Untitled recipe"}" will be removed for good.
          </p>
          <div className={styles.dialogActions}>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                store.deleteRecipe(recipe.id);
                navigate("/recipes");
              }}
            >
              <Trash2 size={15} />
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
