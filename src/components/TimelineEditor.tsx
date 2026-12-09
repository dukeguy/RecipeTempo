import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

interface DragPreview {
  stepId: string;
  lane: number;
  startMinutes: number;
  durationMinutes: number;
}

interface LayoutInfo {
  columnIndex: number;
  columnCount: number;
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

// Two steps in the same lane can end up with overlapping time ranges
// (dragged there on purpose, or just mid-rearrangement). Rendered as plain
// full-width blocks, whichever paints on top completely hides the other one
// from clicks. This lays overlapping steps out side-by-side within their
// lane instead, the way a calendar day view handles overlapping events, so
// every step stays independently clickable.
function computeOverlapLayout(laneSteps: RecipeStep[]): Map<string, LayoutInfo> {
  const sorted = [...laneSteps].sort((a, b) =>
    a.startMinutes !== b.startMinutes
      ? a.startMinutes - b.startMinutes
      : b.durationMinutes - a.durationMinutes
  );

  const columnEndMinutes: number[] = [];
  const columnByStepId = new Map<string, number>();

  for (const step of sorted) {
    const end = step.startMinutes + step.durationMinutes;
    let columnIndex = columnEndMinutes.findIndex((lastEnd) => lastEnd <= step.startMinutes);
    if (columnIndex === -1) {
      columnIndex = columnEndMinutes.length;
      columnEndMinutes.push(end);
    } else {
      columnEndMinutes[columnIndex] = end;
    }
    columnByStepId.set(step.id, columnIndex);
  }

  const layout = new Map<string, LayoutInfo>();
  for (const step of sorted) {
    const overlapping = sorted.filter(
      (other) =>
        other.startMinutes < step.startMinutes + step.durationMinutes &&
        step.startMinutes < other.startMinutes + other.durationMinutes
    );
    const columnCount = overlapping.reduce(
      (max, other) => Math.max(max, (columnByStepId.get(other.id) ?? 0) + 1),
      1
    );
    layout.set(step.id, {
      columnIndex: columnByStepId.get(step.id) ?? 0,
      columnCount,
    });
  }
  return layout;
}

function computeAllLaneLayouts(allSteps: RecipeStep[]): Map<string, LayoutInfo> {
  const byLane = new Map<number, RecipeStep[]>();
  for (const step of allSteps) {
    const list = byLane.get(step.lane) ?? [];
    list.push(step);
    byLane.set(step.lane, list);
  }
  const combined = new Map<string, LayoutInfo>();
  for (const laneSteps of byLane.values()) {
    for (const [stepId, info] of computeOverlapLayout(laneSteps)) {
      combined.set(stepId, info);
    }
  }
  return combined;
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
  const pendingPreviewRef = useRef<DragPreview | null>(null);
  const rafRef = useRef<number | null>(null);
  const onChangeStepRef = useRef(onChangeStep);
  onChangeStepRef.current = onChangeStep;

  // While a step is being dragged/resized, its position is tracked here —
  // purely local, visual-only state. It updates every frame so the block
  // follows the pointer smoothly. Nothing is written to the recipe store
  // (and so nothing hits localStorage) until the drag ends, at which point
  // we commit one final, minute-snapped value.
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);

  const maxEndMinutes = steps.reduce(
    (max, step) => Math.max(max, step.startMinutes + step.durationMinutes),
    MIN_TRACK_MINUTES
  );
  const trackMinutes = Math.max(maxEndMinutes + 10, MIN_TRACK_MINUTES);
  const trackHeight = trackMinutes * PIXELS_PER_MINUTE;
  const laneWidthPercent = 100 / Math.max(laneCount, 1);

  const layoutSteps = dragPreview
    ? steps.filter((s) => s.id !== dragPreview.stepId)
    : steps;
  const layoutByStepId = useMemo(
    () => computeAllLaneLayouts(layoutSteps),
    [layoutSteps]
  );

  const flushPreview = useCallback(() => {
    rafRef.current = null;
    if (pendingPreviewRef.current) {
      setDragPreview(pendingPreviewRef.current);
    }
  }, []);

  const schedulePreview = useCallback(
    (preview: DragPreview) => {
      pendingPreviewRef.current = preview;
      if (rafRef.current == null) {
        rafRef.current = requestAnimationFrame(flushPreview);
      }
    },
    [flushPreview]
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;

      const deltaY = event.clientY - drag.startClientY;
      const deltaMinutes = deltaY / PIXELS_PER_MINUTE;

      if (drag.mode === "move") {
        const deltaX = event.clientX - drag.startClientX;
        const laneDelta = Math.round(deltaX / Math.max(drag.laneWidthPx, 1));
        const nextLane = Math.min(Math.max(drag.originLane + laneDelta, 0), laneCount - 1);
        const nextStart = Math.max(0, drag.originStart + deltaMinutes);
        schedulePreview({
          stepId: drag.stepId,
          lane: nextLane,
          startMinutes: nextStart,
          durationMinutes: drag.originDuration,
        });
      } else {
        const nextDuration = Math.max(MIN_DURATION, drag.originDuration + deltaMinutes);
        schedulePreview({
          stepId: drag.stepId,
          lane: drag.originLane,
          startMinutes: drag.originStart,
          durationMinutes: nextDuration,
        });
      }
    },
    [laneCount, schedulePreview]
  );

  const commitPreview = useCallback(
    (preview: DragPreview) => {
      const original = steps.find((s) => s.id === preview.stepId);
      if (!original) return;
      const nextLane = Math.min(Math.max(preview.lane, 0), laneCount - 1);
      const nextStart = Math.max(0, snap(preview.startMinutes, SNAP_MINUTES));
      const nextDuration = Math.max(MIN_DURATION, snap(preview.durationMinutes, SNAP_MINUTES));
      if (
        nextLane !== original.lane ||
        nextStart !== original.startMinutes ||
        nextDuration !== original.durationMinutes
      ) {
        onChangeStepRef.current?.({
          ...original,
          lane: nextLane,
          startMinutes: nextStart,
          durationMinutes: nextDuration,
        });
      }
    },
    [steps, laneCount]
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const finalPreview = pendingPreviewRef.current;
    pendingPreviewRef.current = null;
    if (finalPreview) commitPreview(finalPreview);
    setDragPreview(null);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", endDrag);
  }, [handlePointerMove, commitPreview]);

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
    const initialPreview: DragPreview = {
      stepId: step.id,
      lane: step.lane,
      startMinutes: step.startMinutes,
      durationMinutes: step.durationMinutes,
    };
    pendingPreviewRef.current = initialPreview;
    setDragPreview(initialPreview);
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
          const isDragging = dragPreview?.stepId === step.id;
          const effective = isDragging ? dragPreview! : step;
          const layout = isDragging
            ? { columnIndex: 0, columnCount: 1 }
            : layoutByStepId.get(step.id) ?? { columnIndex: 0, columnCount: 1 };
          const subWidthPercent = laneWidthPercent / layout.columnCount;
          const gutter = layout.columnCount > 1 ? 3 : 6;

          return (
            <div
              key={step.id}
              className={[
                styles.block,
                isActive ? styles.blockActive : "",
                isDragging ? styles.blockDragging : "",
              ].join(" ")}
              style={{
                top: effective.startMinutes * PIXELS_PER_MINUTE,
                height: Math.max(effective.durationMinutes * PIXELS_PER_MINUTE, 36),
                left: `calc(${effective.lane * laneWidthPercent + layout.columnIndex * subWidthPercent}% + ${gutter}px)`,
                width: `calc(${subWidthPercent}% - ${gutter * 2}px)`,
                cursor: editable ? (isDragging ? "grabbing" : "grab") : "default",
                zIndex: isDragging ? 40 : 1,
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
              <span className={styles.blockDuration}>{Math.round(effective.durationMinutes)} min</span>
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
