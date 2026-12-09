import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { RecipeStep } from "../lib/recipeTypes";
import styles from "./TimelineEditor.module.css";

const PIXELS_PER_MINUTE = 11;
const MIN_DURATION = 1;
const MIN_TRACK_MINUTES = 30;
const SNAP_MINUTES = 1;

interface DragState {
  mode: "move" | "resize";
  stepId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originStart: number;
  originLane: number;
  originDuration: number;
  laneWidthPx: number;
}

interface TimelineEditorProps {
  steps: RecipeStep[];
  laneCount: number;
  editable: boolean;
  playheadMinutes?: number;
  activeStepId?: string | null;
  onChangeStep?: (step: RecipeStep) => void;
  onAddStep?: (lane: number) => void;
  onDeleteStep?: (stepId: string) => void;
  className?: string;
}

function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function TimelineEditor({
  steps,
  laneCount,
  editable,
  playheadMinutes,
  activeStepId,
  onChangeStep,
  onAddStep,
  onDeleteStep,
  className = "",
}: TimelineEditorProps) {
  const lanesRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const pendingStepRef = useRef<RecipeStep | null>(null);
  const rafRef = useRef<number | null>(null);
  const onChangeStepRef = useRef(onChangeStep);
  onChangeStepRef.current = onChangeStep;
  const [, forceRerender] = useState(0);

  const maxEndMinutes = steps.reduce(
    (max, step) => Math.max(max, step.startMinutes + step.durationMinutes),
    MIN_TRACK_MINUTES
  );
  const trackMinutes = Math.max(maxEndMinutes + 10, MIN_TRACK_MINUTES);
  const trackHeight = trackMinutes * PIXELS_PER_MINUTE;
  const laneWidthPercent = 100 / Math.max(laneCount, 1);

  // During a drag, mousemove/pointermove can fire far more often than the
  // screen repaints (especially on high-poll-rate trackpads/mice). Calling
  // onChangeStep for every single one of those events forced a full store
  // update (and, previously, a synchronous localStorage write) per event,
  // which is what made dragging feel slow. Instead we compute the next
  // step on every pointermove for responsiveness, but only hand it off to
  // the parent (onChangeStep) once per animation frame.
  const flushPendingStep = useCallback(() => {
    rafRef.current = null;
    if (pendingStepRef.current) {
      onChangeStepRef.current?.(pendingStepRef.current);
      pendingStepRef.current = null;
    }
  }, []);

  const scheduleStepChange = useCallback(
    (nextStep: RecipeStep) => {
      pendingStepRef.current = nextStep;
      if (rafRef.current == null) {
        rafRef.current = requestAnimationFrame(flushPendingStep);
      }
    },
    [flushPendingStep]
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const step =
        pendingStepRef.current?.id === drag.stepId
          ? pendingStepRef.current
          : steps.find((s) => s.id === drag.stepId);
      if (!step) return;

      const deltaY = event.clientY - drag.startClientY;
      const deltaMinutesRaw = deltaY / PIXELS_PER_MINUTE;

      if (drag.mode === "move") {
        const deltaX = event.clientX - drag.startClientX;
        const laneDelta = Math.round(deltaX / Math.max(drag.laneWidthPx, 1));
        const nextLane = Math.min(
          Math.max(drag.originLane + laneDelta, 0),
          laneCount - 1
        );
        const nextStart = Math.max(
          0,
          snap(drag.originStart + deltaMinutesRaw, SNAP_MINUTES)
        );
        if (nextLane !== step.lane || nextStart !== step.startMinutes) {
          scheduleStepChange({ ...step, lane: nextLane, startMinutes: nextStart });
        }
      } else {
        const nextDuration = Math.max(
          MIN_DURATION,
          snap(drag.originDuration + deltaMinutesRaw, SNAP_MINUTES)
        );
        if (nextDuration !== step.durationMinutes) {
          scheduleStepChange({ ...step, durationMinutes: nextDuration });
        }
      }
    },
    [steps, laneCount, scheduleStepChange]
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    // Make sure the very last computed position is committed even if it
    // never got its own animation frame.
    if (pendingStepRef.current) {
      onChangeStepRef.current?.(pendingStepRef.current);
      pendingStepRef.current = null;
    }
    forceRerender((n) => n + 1);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", endDrag);
  }, [handlePointerMove]);

  useEffect(() => {
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", endDrag);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [handlePointerMove, endDrag]);

  const beginDrag = (
    mode: "move" | "resize",
    step: RecipeStep,
    event: ReactPointerEvent
  ) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();
    const containerWidth = lanesRef.current?.getBoundingClientRect().width ?? laneCount * 160;
    dragRef.current = {
      mode,
      stepId: step.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originStart: step.startMinutes,
      originLane: step.lane,
      originDuration: step.durationMinutes,
      laneWidthPx: containerWidth / Math.max(laneCount, 1),
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", endDrag);
  };

  const lanes = Array.from({ length: laneCount }, (_, i) => i);

  return (
    <div className={[styles.scrollArea, className].join(" ")}>
      <div className={styles.track} style={{ height: trackHeight }}>
        {typeof playheadMinutes === "number" && (
          <div
            className={styles.playhead}
            style={{ top: playheadMinutes * PIXELS_PER_MINUTE }}
          />
        )}
        <div className={styles.lanes} ref={lanesRef}>
          {lanes.map((lane) => (
            <div key={lane} className={styles.lane} style={{ width: `${laneWidthPercent}%` }}>
              {editable && (
                <button
                  type="button"
                  className={styles.addButton}
                  onClick={() => onAddStep?.(lane)}
                  aria-label={`Add step to lane ${lane + 1}`}
                >
                  <Plus size={14} />
                  Add step
                </button>
              )}
            </div>
          ))}
        </div>
        {steps.map((step) => {
          const isActive = step.id === activeStepId;
          return (
            <div
              key={step.id}
              className={[styles.block, isActive ? styles.blockActive : ""].join(" ")}
              style={{
                top: step.startMinutes * PIXELS_PER_MINUTE,
                height: Math.max(step.durationMinutes * PIXELS_PER_MINUTE, 36),
                left: `calc(${step.lane * laneWidthPercent}% + 6px)`,
                width: `calc(${laneWidthPercent}% - 12px)`,
                cursor: editable ? "grab" : "default",
              }}
              onPointerDown={(event) => beginDrag("move", step, event)}
            >
              <div className={styles.blockHeader}>
                <span className={styles.blockTitle}>{step.title || "Untitled step"}</span>
                {editable && (
                  <button
                    type="button"
                    className={styles.deleteButton}
                    aria-label="Delete step"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => onDeleteStep?.(step.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
              {step.instructions && (
                <p className={styles.blockInstructions}>{step.instructions}</p>
              )}
              <span className={styles.blockDuration}>{step.durationMinutes} min</span>
              {editable && (
                <div
                  className={styles.resizeHandle}
                  onPointerDown={(event) => beginDrag("resize", step, event)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
