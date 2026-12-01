import { vi } from "vitest";

/**
 * Attrappe für eine Drizzle-Abfragekette wie
 * `db.select(…).from(…).innerJoin(…).where(…).orderBy(…)`.
 * Jedes Kettenglied gibt die Attrappe selbst zurück; beim `await` kommt
 * `result` heraus.
 */
export function chain(result: unknown) {
  const link: Record<string, unknown> = {};
  for (const method of [
    "from",
    "innerJoin",
    "leftJoin",
    "where",
    "orderBy",
    "groupBy",
    "limit",
    "set",
    "values",
    "returning",
    "onConflictDoNothing",
    "onConflictDoUpdate",
    "for",
  ]) {
    link[method] = vi.fn(() => link);
  }
  link.then = (resolve: (value: unknown) => unknown) => resolve(result);
  return link;
}
