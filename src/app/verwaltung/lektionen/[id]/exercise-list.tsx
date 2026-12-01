"use client";

import Link from "next/link";
import { reorderExercisesAction } from "@/app/actions/exercises";
import { SortableList } from "@/components/sortable-list";
import {
  type ExerciseType,
  exerciseTypeDescriptions,
  exerciseTypeLabels,
  exerciseTypes,
} from "@/shared/schemas/exercises";

/** Übungen einer Lektion: sortieren, bearbeiten, neue anlegen. */
export function ExerciseList({
  lessonId,
  exercises,
}: {
  lessonId: string;
  exercises: { id: string; title: string; type: ExerciseType }[];
}) {
  const items = exercises.map((exercise) => ({
    id: exercise.id,
    title: exercise.title,
    href: `/verwaltung/uebungen/${exercise.id}`,
    meta: exerciseTypeLabels[exercise.type],
  }));
  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">Noch keine Übungen.</p>
      ) : (
        <SortableList
          key={items.map((item) => item.id).join()}
          items={items}
          onReorder={(ids) => reorderExercisesAction(lessonId, ids)}
          label="Übungen"
        />
      )}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Neue Übung</h3>
        <ul className="grid gap-2 sm:grid-cols-3">
          {exerciseTypes.map((type) => (
            <li key={type}>
              <Link
                href={`/verwaltung/lektionen/${lessonId}/uebungen/neu?typ=${type}`}
                className="flex h-full flex-col gap-1 rounded-xl border border-line-strong p-3 text-sm hover:border-brand"
              >
                <span className="font-medium">
                  + {exerciseTypeLabels[type]}
                </span>
                <span className="text-xs text-ink-muted">
                  {exerciseTypeDescriptions[type]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
