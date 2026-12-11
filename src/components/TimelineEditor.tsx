import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Plus, Trash2, GripVertical, ChevronLeft, ChevronRight } from "lucide-react";
import type { RecipeStep, RecipeStepUpdate } from "../lib/recipeTypes";
import { toDisplayHtml } from "../lib/sanitizeHtml";
import { RichTextEditor } from "./RichTextEditor";
import styles from "./TimelineEditor.module.css";

// Tall enough that even a short (e.g. 5-minute) step has room to show its
// title, at least a couple of lines of instructions, and the duration label.
const PIXELS_PER_MINUTE = 20;
const MIN_DURATION = 1;
const MIN_TRACK_MINUTES = 30;
const SNAP_MINUTES = 1;
const RULER_INTERVAL_MINUTES = 10;
// Below this, a lane's text starts wrapping to 2-3 words a line. Rather than
// let lanes keep shrinking to fit a narrow screen, each lane keeps at least
// this much width and the whole timeline scrolls horizontally instead.
const MIN_LANE_WIDTH_PX = 220;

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
  activeStepIds?: string[];
  onChangeSteps?: (updates: RecipeStepUpdate[]) => void;
  onAddStep?: (lane: number) => void;
  onDeleteStep?: (stepId: string) => void;
  className?: string;
}

function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}

// Compact label for the time ruler, e.g. 0, 10, 50, 1h, 1h10.
function formatRulerLabel(totalMinutes: number): string {
  if (totalMinutes <= 0) return "0";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h${minutes}m`;
}

// Works out how a step currently being dragged (at `dragged`'s position)
// pushes other steps in the same lane out of its way, so nothing ever
// overlaps. Steps on either side of the dragged step's new slot get shifted
// just enough to clear it, cascading outward if that in turn bumps into the
// next one. Returns the new start time for every step that needed to move
// (the dragged step itself is never included - its position is the anchor).
function resolveLaneCollisions(
  allSteps: RecipeStep[],
  dragged: DragPreview
): Map<string, number> {
  const laneSteps = allSteps.filter(
    (step) => step.lane === dragged.lane && step.id !== dragged.stepId
  );
  if (laneSteps.length === 0) return new Map();

  type Item = { id: string; start: number; duration: number; isDragged: boolean };
  const items: Item[] = [
    ...laneSteps.map((step) => ({
      id: step.id,
      start: step.startMinutes,
      duration: step.durationMinutes,
      isDragged: false,
    })),
    {
      id: dragged.stepId,
      start: dragged.startMinutes,
      duration: dragged.durationMinutes,
      isDragged: true,
    },
  ];
  items.sort((a, b) => a.start - b.start || (a.isDragged ? -1 : 1));

  const draggedIndex = items.findIndex((item) => item.isDragged);
  const adjustedStart = new Map<string, number>();

  // Push later steps forward (later in time) if they now overlap.
  for (let i = draggedIndex + 1; i < items.length; i++) {
    const prev = items[i - 1];
    const current = items[i];
    const prevStart = adjustedStart.get(prev.id) ?? prev.start;
    const prevEnd = prevStart + prev.duration;
    const currentStart = adjustedStart.get(current.id) ?? current.start;
    if (currentStart < prevEnd) {
      adjustedStart.set(current.id, prevEnd);
    }
  }

  // Push earlier steps backward (earlier in time) if they now overlap.
  for (let i = draggedIndex - 1; i >= 0; i--) {
    const next = items[i + 1];
    const current = items[i];
    const nextStart = adjustedStart.get(next.id) ?? next.start;
    const currentStart = adjustedStart.get(current.id) ?? current.start;
    const currentEnd = currentStart + current.duration;
    if (currentEnd > nextStart) {
      adjustedStart.set(current.id, Math.max(0, nextStart - current.duration));
    }
  }

  adjustedStart.delete(dragged.stepId);
  return adjustedStart;
}

// A safety net for steps that still happen to overlap (older saved data,
// an imported recipe, etc.) after collision resolution above - lays them
// out side-by-side within their lane instead of letting one hide the
// other, the way a calendar day view handles overlapping events.
function computeOverlapLayout(laneSteps: { id: string; start: number; duration: number }[]): Map<string, LayoutInfo> {
  const sorted = [...laneSteps].sort((a, b) =>
    a.start !== b.start ? a.start - b.start : b.duration - a.duration
  );

  const columnEndMinutes: number[] = [];
  const columnByStepId = new Map<string, number>();

  for (const step of sorted) {
    const end = step.start + step.duration;
    let columnIndex = columnEndMinutes.findIndex((lastEnd) => lastEnd <= step.start);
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
        other.start < step.start + step.duration && step.start < other.start + other.duration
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

function computeAllLaneLayouts(
  allSteps: { id: string; lane: number; start: number; duration: number }[]
): Map<string, LayoutInfo> {
  const byLane = new Map<number, { id: string; start: number; duration: number }[]>();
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
  activeStepIds,
  onChangeSteps,
  onAddStep,
  onDeleteStep,
  className = "",
}: TimelineEditorProps) {
  const lanesRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const pendingPreviewRef = useRef<DragPreview | null>(null);
  const rafRef = useRef<number | null>(null);
  const onChangeStepsRef = useRef(onChangeSteps);
  onChangeStepsRef.current = onChangeSteps;

  // While a step is being dragged/resized, its position is tracked here -
  // purely local, visual-only state. It updates every frame so the block
  // follows the pointer smoothly. Nothing is written to the recipe store
  // (and so nothing hits localStorage) until the drag ends, at which point
  // we commit one final, minute-snapped value for the dragged step plus
  // whichever neighbours it pushed out of the way.
  const [dragPreview, setDragPreview] = useState<DragPreview | null>(null);

  const maxEndMinutes = steps.reduce(
    (max, step) => Math.max(max, step.startMinutes + step.durationMinutes),
    MIN_TRACK_MINUTES
  );
  const trackMinutes = Math.max(maxEndMinutes + 10, MIN_TRACK_MINUTES);
  const trackHeight = trackMinutes * PIXELS_PER_MINUTE;
  const laneWidthPercent = 100 / Math.max(laneCount, 1);

  const rulerMarks = useMemo(() => {
    const marks: number[] = [];
    for (let m = 0; m <= trackMinutes; m += RULER_INTERVAL_MINUTES) marks.push(m);
    return marks;
  }, [trackMinutes]);

  // Where each lane's existing steps end, so the "add step" control can sit
  // just after the last step in that lane instead of at a fixed spot that
  // might land on top of a block.
  const laneEndMinutes = useMemo(() => {
    const ends = new Map<number, number>();
    for (let lane = 0; lane < laneCount; lane++) ends.set(lane, 0);
    for (const step of steps) {
      const end = step.startMinutes + step.durationMinutes;
      ends.set(step.lane, Math.max(ends.get(step.lane) ?? 0, end));
    }
    return ends;
  }, [steps, laneCount]);

  // Live, visual-only push preview: while dragging, work out which other
  // steps in the target lane need to shift to make room, so they visibly
  // move out of the way as you drag, before anything is committed.
  const pushedStartById = useMemo(
    () => (dragPreview ? resolveLaneCollisions(steps, dragPreview) : new Map<string, number>()),
    [steps, dragPreview]
  );

  const layoutByStepId = useMemo(() => {
    const effectiveSteps = steps
      .filter((step) => step.id !== dragPreview?.stepId)
      .map((step) => ({
        id: step.id,
        lane: step.lane,
        start: pushedStartById.get(step.id) ?? step.startMinutes,
        duration: step.durationMinutes,
      }));
    return computeAllLaneLayouts(effectiveSteps);
  }, [steps, dragPreview, pushedStartById]);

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
      const finalDragged: DragPreview = {
        stepId: preview.stepId,
        lane: nextLane,
        startMinutes: nextStart,
        durationMinutes: nextDuration,
      };

      const updates: RecipeStepUpdate[] = [];
      if (
        nextLane !== original.lane ||
        nextStart !== original.startMinutes ||
        nextDuration !== original.durationMinutes
      ) {
        updates.push({
          id: original.id,
          lane: nextLane,
          startMinutes: nextStart,
          durationMinutes: nextDuration,
        });
      }

      const pushes = resolveLaneCollisions(steps, finalDragged);
      for (const [stepId, newStart] of pushes) {
        const pushedOriginal = steps.find((s) => s.id === stepId);
        if (!pushedOriginal) continue;
        const snappedStart = Math.max(0, snap(newStart, SNAP_MINUTES));
        if (snappedStart !== pushedOriginal.startMinutes) {
          updates.push({ id: pushedOriginal.id, startMinutes: snappedStart });
        }
      }

      if (updates.length > 0) {
        onChangeStepsRef.current?.(updates);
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

  // Lanes below MIN_LANE_WIDTH_PX make the track wider than the visible
  // area, so it scrolls horizontally - but nothing else about the layout
  // hints that there's more off to the side. These track how many lanes
  // that actually have a step in them are currently scrolled out of view,
  // on each side - an empty lane off-screen isn't worth flagging, and the
  // count lets the indicator show "how much" is hidden, not just "some".
  const [hiddenLanes, setHiddenLanes] = useState({ left: 0, right: 0 });

  const updateScrollEdges = useCallback(() => {
    const scrollEl = scrollAreaRef.current;
    const lanesEl = lanesRef.current;
    if (!scrollEl || !lanesEl || laneCount === 0) return;

    const viewportRect = scrollEl.getBoundingClientRect();
    // .lanes is `position: absolute; inset: 0` within .track, so its rect
    // is exactly the track's rect too - reused below for the vertical
    // (time axis) check as well as the horizontal (lane) one.
    const lanesRect = lanesEl.getBoundingClientRect();
    const laneWidthPx = lanesRect.width / laneCount;

    // A lane only "has a step in it" right now if that step is also
    // within the part of the timeline currently visible vertically - the
    // timeline scrolls vertically too, so a lane can easily have steps
    // elsewhere in time without anything currently on screen for it.
    const lanesWithVisibleSteps = new Set<number>();
    for (const step of steps) {
      const stepTop = lanesRect.top + step.startMinutes * PIXELS_PER_MINUTE;
      const stepBottom = lanesRect.top + (step.startMinutes + step.durationMinutes) * PIXELS_PER_MINUTE;
      if (stepBottom > viewportRect.top + 1 && stepTop < viewportRect.bottom - 1) {
        lanesWithVisibleSteps.add(step.lane);
      }
    }

    let left = 0;
    let right = 0;
    for (let lane = 0; lane < laneCount; lane++) {
      if (!lanesWithVisibleSteps.has(lane)) continue;
      const laneLeft = lanesRect.left + lane * laneWidthPx;
      const laneRight = laneLeft + laneWidthPx;
      // A lane only counts as hidden if NONE of it is on screen - one
      // that's merely half-cut-off at the edge is already visible enough
      // to notice, so it isn't counted as "hidden".
      if (laneRight <= viewportRect.left + 1) left++;
      else if (laneLeft >= viewportRect.right - 1) right++;
    }
    setHiddenLanes((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, [laneCount, steps]);

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    updateScrollEdges();
    el.addEventListener("scroll", updateScrollEdges, { passive: true });
    const resizeObserver = new ResizeObserver(updateScrollEdges);
    resizeObserver.observe(el);
    window.addEventListener("resize", updateScrollEdges);
    return () => {
      el.removeEventListener("scroll", updateScrollEdges);
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateScrollEdges);
    };
  }, [updateScrollEdges]);

  // The track's own width depends on laneCount (each lane has a minimum
  // width before the row starts scrolling), so re-check whenever the
  // number of lanes - or the steps that might change the track's height/
  // content - changes, not just on user scroll/window resize.
  useEffect(() => {
    updateScrollEdges();
  }, [laneCount, steps, updateScrollEdges]);

  return (
    <div className={[styles.wrap, className].join(" ")}>
      <div className={styles.scrollArea} ref={scrollAreaRef}>
      <div className={styles.trackRow}>
        <div className={styles.ruler} style={{ height: trackHeight }}>
          {rulerMarks.map((mark) => (
            <div
              key={mark}
              className={styles.rulerMark}
              style={{ top: mark * PIXELS_PER_MINUTE }}
            >
              <span className={styles.rulerLabel}>{formatRulerLabel(mark)}</span>
            </div>
          ))}
        </div>
        <div
          className={styles.track}
          style={{ height: trackHeight, minWidth: laneCount * MIN_LANE_WIDTH_PX }}
        >
          {typeof playheadMinutes === "number" && (
            <div
              className={styles.playhead}
              style={{ top: playheadMinutes * PIXELS_PER_MINUTE }}
            />
          )}
          <div className={styles.lanes} ref={lanesRef}>
            {lanes.map((lane) => (
              <div key={lane} className={styles.lane} style={{ width: `${laneWidthPercent}%` }} />
            ))}
          </div>
          {editable &&
            lanes.map((lane) => {
              const laneEnd = laneEndMinutes.get(lane) ?? 0;
              return (
                <button
                  key={`add-${lane}`}
                  type="button"
                  className={styles.addButton}
                  style={{
                    top: laneEnd * PIXELS_PER_MINUTE + (laneEnd > 0 ? 8 : 0),
                    left: `calc(${lane * laneWidthPercent}% + 6px)`,
                    width: `calc(${laneWidthPercent}% - 12px)`,
                  }}
                  onClick={() => onAddStep?.(lane)}
                  aria-label={`Add step to lane ${lane + 1}`}
                >
                  <Plus size={14} />
                  Add step
                </button>
              );
            })}
        {steps.map((step) => {
          const isActive = activeStepIds?.includes(step.id) ?? false;
          const isDragging = dragPreview?.stepId === step.id;
          const pushedStart = !isDragging ? pushedStartById.get(step.id) : undefined;
          const effective = isDragging
            ? dragPreview!
            : pushedStart !== undefined
              ? { ...step, startMinutes: pushedStart }
              : step;
          const layout = isDragging
            ? { columnIndex: 0, columnCount: 1 }
            : layoutByStepId.get(step.id) ?? { columnIndex: 0, columnCount: 1 };
          const subWidthPercent = laneWidthPercent / layout.columnCount;
          const gutter = layout.columnCount > 1 ? 2 : 4;

          return (
            <div
              key={step.id}
              className={[
                styles.block,
                !editable ? styles.blockViewOnly : "",
                isActive ? styles.blockActive : "",
                isDragging ? styles.blockDragging : "",
                pushedStart !== undefined ? styles.blockPushed : "",
              ].join(" ")}
              style={{
                top: effective.startMinutes * PIXELS_PER_MINUTE,
                height: Math.max(effective.durationMinutes * PIXELS_PER_MINUTE, 48),
                left: `calc(${effective.lane * laneWidthPercent + layout.columnIndex * subWidthPercent}% + ${gutter}px)`,
                width: `calc(${subWidthPercent}% - ${gutter * 2}px)`,
                cursor: editable ? (isDragging ? "grabbing" : "grab") : "default",
                zIndex: isDragging ? 40 : 1,
              }}
              onPointerDown={(event) => beginDrag("move", step, event)}
            >
              <div className={styles.blockHeader}>
                {editable && (
                  // A dedicated, generously-sized grab point for moving the
                  // step. The whole card still starts a move too (handy on
                  // desktop), but on a touch screen almost the entire card
                  // is text you're meant to tap into, leaving nowhere easy
                  // to grab - this fixes that.
                  <div
                    className={styles.dragHandle}
                    aria-label="Move step"
                    onPointerDown={(event) => beginDrag("move", step, event)}
                  >
                    <GripVertical size={14} />
                  </div>
                )}
                {editable ? (
                  <textarea
                    className={styles.blockTitleInput}
                    value={step.title}
                    placeholder="Step title"
                    rows={1}
                    onPointerDown={(event) => event.stopPropagation()}
                    onChange={(event) =>
                      onChangeStepsRef.current?.([{ id: step.id, title: event.target.value }])
                    }
                    ref={(el) => {
                      // Auto-grow to fit wrapped title text instead of
                      // scrolling sideways like a single-line <input> would.
                      if (el) {
                        el.style.height = "auto";
                        el.style.height = `${el.scrollHeight}px`;
                      }
                    }}
                  />
                ) : (
                  <span className={styles.blockTitle}>{step.title || "Untitled step"}</span>
                )}
                <div className={styles.blockHeaderRight}>
                  <span className={styles.blockDuration}>
                    {Math.round(effective.durationMinutes)} min
                  </span>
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
              </div>
              {editable ? (
                <RichTextEditor
                  value={step.instructions}
                  placeholder="Instructions"
                  onChange={(html) =>
                    onChangeStepsRef.current?.([{ id: step.id, instructions: html }])
                  }
                />
              ) : (
                step.instructions && (
                  <div
                    className={[styles.blockInstructions, styles.blockInstructionsExpanded].join(
                      " "
                    )}
                    dangerouslySetInnerHTML={{ __html: toDisplayHtml(step.instructions) }}
                  />
                )
              )}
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
      </div>
      {hiddenLanes.left > 0 && (
        <div
          className={[styles.edgeFade, styles.edgeFadeLeft].join(" ")}
          aria-label={`${hiddenLanes.left} more lane${hiddenLanes.left === 1 ? "" : "s"} to the left`}
        >
          {Array.from({ length: hiddenLanes.left }, (_, i) => (
            <ChevronLeft key={i} size={18} className={styles.edgeChevron} />
          ))}
        </div>
      )}
      {hiddenLanes.right > 0 && (
        <div
          className={[styles.edgeFade, styles.edgeFadeRight].join(" ")}
          aria-label={`${hiddenLanes.right} more lane${hiddenLanes.right === 1 ? "" : "s"} to the right`}
        >
          {Array.from({ length: hiddenLanes.right }, (_, i) => (
            <ChevronRight key={i} size={18} className={styles.edgeChevron} />
          ))}
        </div>
      )}
    </div>
  );
}
