import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  SkipBack,
  StepBack,
  StepForward,
  Carrot,
} from "lucide-react";
import type { RecipeStore } from "../lib/useRecipeStore";
import { effectiveLaneCount } from "../lib/recipeTypes";
import { Button } from "../components/ui/Button";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/ToggleGroup";
import { Dialog, DialogContent } from "../components/ui/Dialog";
import { TimelineEditor } from "../components/TimelineEditor";
import { IngredientEditor } from "../components/IngredientEditor";
import { playChime, announce } from "../lib/audioCues";
import styles from "./RecipeLivePage.module.css";

const SPEED_OPTIONS = [1, 2, 4, 8] as const;

const TICK_MS = 250;

function formatClock(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function RecipeLivePage({ store }: { store: RecipeStore }) {
  const { recipeId } = useParams();
  const navigate = useNavigate();
  const recipe = useMemo(
    () => store.recipes.find((r) => r.id === recipeId),
    [store.recipes, recipeId]
  );

  // Starts going automatically the moment you land on this page - no need
  // to press play after "Start cooking".
  const [isPlaying, setIsPlaying] = useState(true);
  // A brief one-off nudge pointing at the play/pause button each time a
  // recipe is started, since the timeline only becomes editable once
  // paused - easy to miss the first time. Disappears on its own, or the
  // moment the button's actually used.
  const [showPauseHint, setShowPauseHint] = useState(true);
  const [showBackWarning, setShowBackWarning] = useState(false);
  // Lets you glance at the full ingredient list (with quantities) without
  // pausing or leaving live mode - e.g. you've already got the dried
  // oregano out but can't recall if it was 1 tsp or 1 tbsp.
  const [showIngredients, setShowIngredients] = useState(false);
  const wasPlayingBeforeBackRef = useRef(false);
  const [playheadSeconds, setPlayheadSeconds] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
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
      const deltaSeconds = ((now - last) / 1000) * speed;
      setPlayheadSeconds((prev) => prev + deltaSeconds);
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [isPlaying, speed]);

  useEffect(() => {
    const timeout = setTimeout(() => setShowPauseHint(false), 4000);
    return () => clearTimeout(timeout);
  }, []);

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

  // Stop the clock once the recipe runs out rather than letting it keep
  // ticking (and re-triggering "coming up" checks) past the last step.
  useEffect(() => {
    if (!recipe || !isPlaying) return;
    const totalM = Math.max(
      ...recipe.steps.map((s) => s.startMinutes + s.durationMinutes),
      1
    );
    if (playheadSeconds / 60 >= totalM) setIsPlaying(false);
  }, [playheadSeconds, recipe, isPlaying]);

  if (!recipe) {
    return <div className={styles.page}>Loading...</div>;
  }

  const playheadMinutes = playheadSeconds / 60;
  const laneCount = effectiveLaneCount(recipe);
  // Lanes can overlap on purpose (e.g. something simmering while something
  // else bakes), so more than one step can genuinely be "current" at once -
  // find all of them, not just the first match, or the others would get
  // clamped to a 3-line preview instead of showing their full instructions.
  const activeSteps = recipe.steps.filter(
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

  // The distinct points in time where some step starts, across every lane -
  // these are the "stops" the previous/next step buttons jump between,
  // rather than a fixed time increment like the 1-minute rewind/fast-
  // forward buttons.
  const stepStartMinutes = Array.from(new Set(recipe.steps.map((s) => s.startMinutes))).sort(
    (a, b) => a - b
  );

  const goToPreviousStep = () => {
    const previous = [...stepStartMinutes].reverse().find((t) => t < playheadMinutes - 1 / 60);
    setPlayheadSeconds((previous ?? 0) * 60);
  };

  const goToNextStep = () => {
    const next = stepStartMinutes.find((t) => t > playheadMinutes + 1 / 60);
    setPlayheadSeconds((next ?? totalMinutes) * 60);
  };

  const restart = () => {
    warnedStepIds.current.clear();
    previousPlayheadMinutesRef.current = 0;
    setPlayheadSeconds(0);
  };

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button
          type="button"
          className={styles.backLink}
          onClick={() => {
            // Once the recipe's finished there's no running timer left to
            // lose, so leaving needs no confirmation - otherwise, going back
            // remounts this page next time and starts the clock over from
            // scratch.
            if (isFinished) {
              navigate(`/recipes/${recipe.id}`);
              return;
            }
            wasPlayingBeforeBackRef.current = isPlaying;
            setIsPlaying(false);
            setShowBackWarning(true);
          }}
        >
          <ArrowLeft size={16} />
          Back to recipe
        </button>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{recipe.title || "Untitled recipe"}</h1>
          <Button variant="outline" size="sm" onClick={() => setShowIngredients(true)}>
            <Carrot size={15} />
            Ingredients
          </Button>
        </div>
      </div>

      <div className={styles.transportBar}>
        <Button
          variant="outline"
          size="icon"
          onClick={restart}
          aria-label="Restart from the beginning"
        >
          <SkipBack size={16} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={goToPreviousStep}
          aria-label="Previous step"
        >
          <StepBack size={16} />
        </Button>
        <Button variant="outline" size="icon" onClick={() => seek(-1)} aria-label="Rewind 1 minute">
          <RotateCcw size={16} />
        </Button>
        <span className={styles.playPauseWrap}>
          {showPauseHint && (
            <span className={styles.pauseHint} role="status">
              Pause to make edits
            </span>
          )}
          <Button
            size="icon"
            onClick={() => {
              setIsPlaying((prev) => !prev);
              setShowPauseHint(false);
            }}
            aria-label={isPlaying ? "Pause" : "Play"}
            disabled={isFinished}
          >
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          </Button>
        </span>
        <Button variant="outline" size="icon" onClick={() => seek(1)} aria-label="Fast-forward 1 minute">
          <RotateCw size={16} />
        </Button>
        <Button variant="outline" size="icon" onClick={goToNextStep} aria-label="Next step">
          <StepForward size={16} />
        </Button>
        <span className={styles.speedGroup}>
          <span className={styles.speedLabel}>Speed</span>
          <ToggleGroup value={String(speed)} onValueChange={(value) => setSpeed(Number(value))}>
            {SPEED_OPTIONS.map((option) => (
              <ToggleGroupItem key={option} value={String(option)}>
                {option}x
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </span>
        <span className={styles.clock}>
          {formatClock(playheadSeconds)} <span className={styles.clockSeparator}>/</span>{" "}
          {formatClock(totalMinutes * 60)}
        </span>
      </div>

      {isFinished && <p className={styles.finishedBanner}>All done — enjoy!</p>}

      <TimelineEditor
        steps={recipe.steps}
        laneCount={laneCount}
        editable={!isPlaying}
        playheadMinutes={playheadMinutes}
        activeStepIds={activeSteps.map((step) => step.id)}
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

      <Dialog
        open={showBackWarning}
        onOpenChange={(open) => {
          setShowBackWarning(open);
          // Covers every way the dialog can be dismissed without confirming
          // (Cancel, the X button, Escape, clicking the overlay) - all of
          // them should resume playback if it was running before.
          if (!open && wasPlayingBeforeBackRef.current) setIsPlaying(true);
        }}
      >
        <DialogContent title="Leave this cooking session?">
          <p className={styles.dialogBody}>
            Going back resets the timer to 0:00 - this run's progress won't be saved.
          </p>
          <div className={styles.dialogActions}>
            <Button variant="outline" onClick={() => setShowBackWarning(false)}>
              Keep cooking
            </Button>
            <Button variant="danger" onClick={() => navigate(`/recipes/${recipe.id}`)}>
              Go back
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showIngredients} onOpenChange={setShowIngredients}>
        <DialogContent title={recipe.servings ? `Ingredients (${recipe.servings} servings)` : "Ingredients"}>
          <IngredientEditor ingredients={recipe.ingredients} editable={false} onChange={() => {}} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
