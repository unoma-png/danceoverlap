"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState, useTransition } from "react";
import { saveRanking } from "./actions";
import { danceName } from "@/lib/dances";
import { normalizeRanking, reorder } from "@/lib/ranking";
import { MAX_RANKED_DANCES } from "@/lib/types";

function Row({ id, position, onRemove }: { id: number; position: number; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-xl border bg-white px-3 py-3 ${
        isDragging ? "z-10 border-brand-600 shadow-lg" : "border-stone-200"
      }`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">
        {position}
      </span>
      <span className="flex-1 font-semibold">{danceName(id)}</span>
      <button
        type="button"
        aria-label={`Reorder ${danceName(id)}. Press space, then use arrow keys.`}
        className="cursor-grab touch-none rounded p-1.5 text-stone-500 hover:bg-stone-100 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <span aria-hidden="true">⠿</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${danceName(id)} from ranking`}
        className="rounded p-1.5 text-stone-500 hover:bg-stone-100"
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  );
}

export function RankingEditor({ knownIds, initialRanked }: { knownIds: number[]; initialRanked: number[] }) {
  const [ranked, setRanked] = useState<number[]>(() => normalizeRanking(initialRanked, knownIds));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSaved = useRef<number[]>(ranked);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function persist(next: number[]) {
    setRanked(next);
    setStatus("saving");
    setMessage(null);
    startTransition(async () => {
      const res = await saveRanking(next);
      if (res.ok) {
        lastSaved.current = next;
        setStatus("saved");
      } else {
        setRanked(lastSaved.current); // roll back
        setStatus("error");
        setMessage(res.message ?? "Could not save your ranking.");
      }
    });
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ranked.indexOf(Number(active.id));
    const to = ranked.indexOf(Number(over.id));
    if (from < 0 || to < 0) return;
    persist(reorder(ranked, from, to));
  }

  const unranked = knownIds.filter((id) => !ranked.includes(id));
  const full = ranked.length >= MAX_RANKED_DANCES;

  return (
    <div className="space-y-4">
      {ranked.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-500">
          Add your favorite dances below, then drag to put them in order.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ranked} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2" aria-label="Your top dances, favorite first">
              {ranked.map((id, i) => (
                <Row key={id} id={id} position={i + 1} onRemove={() => persist(ranked.filter((r) => r !== id))} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <p className="text-sm text-stone-500" role="status" aria-live="polite">
        {status === "saving" && "Saving…"}
        {status === "saved" && "Saved. Only you can see this."}
        {status === "idle" && "Private: only you can see your ranking."}
        {status === "error" && <span className="font-medium text-red-700">{message}</span>}
      </p>

      {unranked.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold">
            {full ? `Top ${MAX_RANKED_DANCES} is full. Remove one to add another.` : "Add to your top 6"}
          </p>
          <ul className="flex flex-wrap gap-2">
            {unranked.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  disabled={full}
                  onClick={() => persist([...ranked, id])}
                  className="chip gap-1 hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span aria-hidden="true">+</span> {danceName(id)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
