import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { ValidationError } from "@/server/errors";
import { getAssignedCourseIds, listSections } from "@/server/services/catalog";
import { search } from "@/server/services/search";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({ db: { select: vi.fn() } }));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set<string>()),
  listSections: vi.fn(async () => []),
}));

const mocked = vi.mocked(db);
const student: CurrentUser = {
  id: "s1",
  name: "S",
  email: "s@example.com",
  role: "STUDENT",
};
const course = {
  id: "00000000-0000-4000-8000-0000000000c1",
  slug: "kurs",
  title: "Kurs",
  published: true,
};

const lesson = (overrides: Record<string, unknown>) => ({
  id: "00000000-0000-4000-8000-0000000000d1",
  slug: "lektion",
  title: "Lektion",
  published: true,
  freePreview: false,
  titleHit: false,
  snippet: "Text mit ⟦Treffer⟧ und **Markdown**",
  course,
  sectionSlug: "bereich",
  ...overrides,
});

const post = (overrides: Record<string, unknown>) => ({
  id: "00000000-0000-4000-8000-0000000000e1",
  title: "Beitrag",
  status: "PUBLISHED",
  hiddenAt: null,
  authorId: "lehrerin",
  author: "Lehrerin",
  titleHit: false,
  snippet: "Ein ⟦Treffer⟧",
  ...overrides,
});

/** Reihenfolge der Abfragen: Bereiche, Kurse, Lektionen, Beiträge. */
function queue(rows: {
  sections?: unknown[];
  courses?: unknown[];
  lessons?: unknown[];
  posts?: unknown[];
}) {
  for (const result of [
    rows.sections ?? [],
    rows.courses ?? [],
    rows.lessons ?? [],
    rows.posts ?? [],
  ]) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
  vi.mocked(getAssignedCourseIds).mockResolvedValue(new Set());
  vi.mocked(listSections).mockResolvedValue([]);
});

describe("search", () => {
  it("verlangt mindestens 2 Zeichen", async () => {
    await expect(search(null, { q: "a" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(search(null, {})).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.select).not.toHaveBeenCalled();
  });

  it("nur Sonderzeichen: keine Abfrage, leeres Ergebnis", async () => {
    await expect(search(null, { q: "!!!" })).resolves.toMatchObject({
      lessons: [],
      posts: [],
    });
    expect(mocked.select).not.toHaveBeenCalled();
  });

  it("Besucher: gesperrte Lektionen nur über den Titel – ohne Ausschnitt", async () => {
    queue({
      lessons: [
        lesson({ slug: "nur-im-text" }),
        lesson({ slug: "im-titel", titleHit: true }),
        lesson({ slug: "probe", freePreview: true }),
      ],
    });
    const result = await search(null, { q: "treffer" });
    expect(result.lessons.map((l) => [l.slug, l.snippet])).toEqual([
      ["im-titel", null],
      ["probe", "Text mit ⟦Treffer⟧ und Markdown"],
    ]);
  });

  it("Angemeldete: Treffer im Text mit Ausschnitt", async () => {
    queue({ lessons: [lesson({})] });
    const result = await search(student, { q: "treffer" });
    expect(result.lessons[0]?.snippet).toBe("Text mit ⟦Treffer⟧ und Markdown");
  });

  it("unveröffentlichte Lektionen fallen für Studenten heraus", async () => {
    queue({
      lessons: [
        lesson({ slug: "entwurf", published: false }),
        lesson({
          slug: "kurs-entwurf",
          course: { ...course, published: false },
        }),
      ],
    });
    expect((await search(student, { q: "treffer" })).lessons).toEqual([]);
  });

  it("Lehrer finden Entwürfe nur in ihren Kursen", async () => {
    vi.mocked(getAssignedCourseIds).mockResolvedValue(new Set([course.id]));
    queue({
      lessons: [
        lesson({ slug: "eigener-entwurf", published: false }),
        lesson({
          slug: "fremder-entwurf",
          published: false,
          course: { ...course, id: "anderer-kurs" },
        }),
      ],
    });
    const teacher = { ...student, role: "TEACHER" as const };
    const result = await search(teacher, { q: "treffer" });
    expect(result.lessons.map((l) => l.slug)).toEqual(["eigener-entwurf"]);
  });

  it("Beiträge: Besucher nur über den Titel und ohne Text; Ausgeblendetes nie", async () => {
    queue({
      posts: [
        post({ id: "00000000-0000-4000-8000-0000000000e2" }),
        post({ id: "00000000-0000-4000-8000-0000000000e3", titleHit: true }),
        post({
          id: "00000000-0000-4000-8000-0000000000e4",
          titleHit: true,
          hiddenAt: new Date(),
        }),
      ],
    });
    const result = await search(null, { q: "treffer" });
    expect(result.posts).toEqual([
      {
        id: "00000000-0000-4000-8000-0000000000e3",
        title: "Beitrag",
        author: "Lehrerin",
        snippet: null,
      },
    ]);
  });

  it("Bereiche nur, wenn sie sichtbar sind (mindestens ein sichtbarer Kurs)", async () => {
    vi.mocked(listSections).mockResolvedValue([{ id: "sichtbar" } as never]);
    queue({
      sections: [
        {
          id: "sichtbar",
          slug: "a",
          title: "A",
          titleAr: null,
          description: "",
        },
        { id: "leer", slug: "b", title: "B", titleAr: null, description: "" },
      ],
    });
    const result = await search(null, { q: "bereich" });
    expect(result.sections.map((s) => s.slug)).toEqual(["a"]);
  });
});
