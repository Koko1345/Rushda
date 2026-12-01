"use client";

import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  type ScreenReaderInstructions,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import Link from "next/link";
import { type ReactNode, useId, useState, useTransition } from "react";
import { Badge } from "@/components/badge";
import type { FormState } from "@/shared/form-state";

// Sortierbare Liste per Drag-and-Drop (dnd-kit). Bedienbar mit Maus, Touch und
// Tastatur (Griff fokussieren → Leertaste → Pfeiltasten → Leertaste).
// Doku: https://docs.dndkit.com/presets/sortable

export type SortableItem = {
  id: string;
  title: string;
  /** Optional: Titel als Link. */
  href?: string;
  meta?: string;
  badges?: { label: string; tone: "draft" | "preview" | "neutral" }[];
};

type SortableListProps = {
  items: SortableItem[];
  /** Server Action: speichert die neue Reihenfolge (alle IDs). */
  onReorder: (orderedIds: string[]) => Promise<FormState>;
  /** Beschriftung der Liste für Screenreader, z. B. "Bereiche". */
  label: string;
  /** Optional: zusätzliche Knöpfe je Eintrag (z. B. Umbenennen, Löschen). */
  renderActions?: (item: SortableItem) => ReactNode;
};

const screenReaderInstructions: ScreenReaderInstructions = {
  draggable:
    "Zum Aufnehmen Leertaste oder Enter drücken. Mit den Pfeiltasten verschieben, mit Leertaste oder Enter ablegen, mit Escape abbrechen.",
};

export function SortableList({
  items,
  onReorder,
  label,
  renderActions,
}: SortableListProps) {
  const [order, setOrder] = useState(items);
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();
  const dndId = useId();

  const sensors = useSensors(
    // Erst ab 5 px Bewegung ziehen – ein normaler Klick bleibt ein Klick.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const titleOf = (id: string | number) =>
    order.find((item) => item.id === id)?.title ?? "";
  const positionOf = (id: string | number) =>
    order.findIndex((item) => item.id === id) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `„${titleOf(active.id)}“ aufgenommen, Position ${positionOf(active.id)} von ${order.length}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `„${titleOf(active.id)}“ ist jetzt über Position ${positionOf(over.id)}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `„${titleOf(active.id)}“ auf Position ${positionOf(over.id)} abgelegt.`
        : `„${titleOf(active.id)}“ abgelegt.`,
    onDragCancel: ({ active }) =>
      `Verschieben abgebrochen. „${titleOf(active.id)}“ bleibt an seinem Platz.`,
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }
    const previous = order;
    const next = arrayMove(
      order,
      order.findIndex((item) => item.id === active.id),
      order.findIndex((item) => item.id === over.id),
    );
    // Sofort anzeigen ("optimistisch"), dann speichern; bei Fehler zurück.
    setOrder(next);
    setError(undefined);
    startTransition(async () => {
      const result = await onReorder(next.map((item) => item.id));
      if (result.message) {
        setOrder(previous);
        setError(result.message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements, screenReaderInstructions }}
      >
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ul
            aria-label={label}
            aria-busy={pending}
            className="flex flex-col divide-y divide-line rounded-2xl border border-line"
          >
            {order.map((item) => (
              <SortableRow
                key={item.id}
                item={item}
                actions={renderActions?.(item)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <p
        aria-live="polite"
        className="min-h-5 text-sm text-danger empty:hidden"
      >
        {error}
      </p>
    </div>
  );
}

function SortableRow({
  item,
  actions,
}: {
  item: SortableItem;
  actions?: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: transform
          ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
          : undefined,
        transition,
      }}
      className={`flex items-center gap-3 bg-[var(--background)] p-3 ${
        isDragging ? "relative z-10 shadow-lg" : ""
      }`}
    >
      {/* Nur der Griff startet das Ziehen – der Titel bleibt ein normaler Link. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`„${item.title}“ verschieben`}
        className="cursor-grab touch-none rounded px-2 py-1 text-ink-subtle hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-brand active:cursor-grabbing"
      >
        <span aria-hidden="true">⠿</span>
      </button>
      {item.href ? (
        <Link href={item.href} className="flex-1 font-medium hover:underline">
          {item.title}
        </Link>
      ) : (
        <span className="flex-1 font-medium break-all">{item.title}</span>
      )}
      {item.badges?.map((badge) => (
        <Badge key={badge.label} tone={badge.tone}>
          {badge.label}
        </Badge>
      ))}
      {item.meta && (
        <span className="text-sm text-ink-subtle">{item.meta}</span>
      )}
      {actions}
    </li>
  );
}
