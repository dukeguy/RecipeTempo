import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Play, Pause, RotateCcw, RotateCw } from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import { effectiveLaneCount, formatMinutes } from "../lib/recipeTypes";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { TimelineEditor } from "../components/TimelineEditor";
import { playChime, announce } from "../lib/audioCues";
import styles from "./RecipeLivePage.module.css";

const TICK_MS = 250;

export function RecipeLivePage({ store }: { store: RecipeStore }) {
  const { recipeId } = useParams();
  const navigate = useNavigate();
  const recipe = useMemo(
    () => store.recipes.find((r) => r.id === recipeId),
    [store.recipes, recipeId]
  );

  const [playheadSeconds, setPlayheadSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const warnedStepIds = useRef<Set<string>>(new Set());
  const lastTickRef = useRef<number | null>(null);
  const previousPlayheadMinutesRef = useRef(0);

  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      return;
    }
    const interval = setInterval(() => {
      const now = performance.now();
      const last = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const deltaSeconds = (now - last) / 1000;
      setPlayheadSeconds((prev) => prev + deltaSeconds);
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Fires the "coming up" chime + spoken alert exactly once per step, the
  // moment the playhead crosses one minute before that step's start.
  // Comparing to the previous tick (rather than checking whether we're
  // currently sitting inside some ad-hoc tiny window) means this can't miss
  // the moment just because a tick landed a few milliseconds either side of
  // it - a real risk with a narrow instantaneous check, since ticks don't
  // land at perfectly even intervals (background tabs get throttled, etc).
  // Rewinding back past a step's warning point clears it, so fast-forwarding
  // through it again later re-triggers the alert.
  useEffect(() => {
    if (!recipe) return;
    const playheadMinutes = playheadSeconds / 60;
    const previousPlayheadMinutes = previousPlayheadMinutesRef.current;

    for (const step of recipe.steps) {
      const warnAtMinutes = step.startMinutes - 1;
      const alreadyWarned = warnedStepIds.current.has(step.id);

      if (
        !alreadyWarned &&
        playheadMinutes >= warnAtMinutes &&
        previousPlayheadMinutes < warnAtMinutes &&
        playheadMinutes < step.startMinutes
      ) {
        warnedStepIds.current.add(step.id);
        playChime();
        announce(`Coming up in one minute: ${step.title}`);
      } else if (alreadyWarned && playheadMinutes < warnAtMinutes) {
        warnedStepIds.current.delete(step.id);
      }
    }

    previousPlayheadMinutesRef.current = playheadMinutes;
  }, [playheadSeconds, recipe]);

  if (!recipe) {
    return <div className={styles.page}>Loading...</div>;
  }

  const playheadMinutes = playheadSeconds / 60;
  const laneCount = effectiveLaneCount(recipe);
  const activeStep = recipe.steps.find(
    (step) =>
      playheadMinutes >= step.startMinutes &&
      playheadMinutes < step.startMinutes + step.durationMinutes
  );
  const totalMinutes = Math.max(
    ...recipe.steps.map((s) => s.startMinutes + s.durationMinutes),
    1
  );
  const isFinished = playheadMinutes >= totalMinutes;

  const seek = (deltaMinutes: number) => {
    setPlayheadSeconds((prev) =>
      Math.max(0, Math.min(prev + deltaMinutes * 60, totalMinutes * 60))
    );
  };

  const updateStep = (stepId: string, patch: Partial<(typeof recipe.steps)[number]>) => {
    store.upsertRecipe({
      ...recipe,
      steps: recipe.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link to={`/recipes/${recipe.id}`} className={styles.backLink}>
          <ArrowLeft size={16} />
          Back to recipe
        </Link>
        <h1 className={styles.title}>{recipe.title || "Untitled recipe"}</h1>
      </div>

      <div className={styles.transportBar}>
        <Button variant="outline" size="icon" onClick={() => seek(-1)} aria-label="Rewind 1 minute">
          <RotateCcw size={16} />
        </Button>
        <Button
          size="icon"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? "Pause" : "Play"}
          disabled={isFinished}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </Button>
        <Button variant="outline" size="icon" onClick={() => seek(1)} aria-label="Fast-forward 1 minute">
          <RotateCw size={16} />
        </Button>
        <span className={styles.clock}>
          {formatMinutes(playheadMinutes)} / {formatMinutes(totalMinutes)}
        </span>
      </div>

      {isFinished && <p className={styles.finishedBanner}>All done — enjoy!</p>}

      {!isPlaying && activeStep && (
        <div className={styles.editPanel}>
          <span className={styles.editLabel}>Adjust this step (paused)</span>
          <Input
            value={activeStep.title}
            onChange={(e) => updateStep(activeStep.id, { title: e.target.value })}
            placeholder="Step title"
          />
          <Input
            value={activeStep.instructions}
            onChange={(e) => updateStep(activeStep.id, { instructions: e.target.value })}
            placeholder="Instructions"
          />
        </div>
      )}

      <TimelineEditor
        steps={recipe.steps}
        laneCount={laneCount}
        editable={!isPlaying}
        playheadMinutes={playheadMinutes}
        activeStepId={activeStep?.id ?? null}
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
      />
    </div>
  );
}
