import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "@/server/errors";
import { viewerPoll } from "@/server/services/feed";
import { notify } from "@/server/services/notifications";
import {
  decideReport,
  reportContent,
  reportRateLimit,
} from "@/server/services/reports";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn() },
}));
vi.mock("@/server/services/notifications", () => ({ notify: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set()),
}));
vi.mock("@/server/storage", () => ({}));

const mocked = vi.mocked(db);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}
const user = (role: CurrentUser["role"], id: string): CurrentUser => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role,
});
const teacher = user("TEACHER", "lehrerin");
const student = user("STUDENT", "studentin");
const admin = user("ADMIN", "admin");
const postId = "00000000-0000-4000-8000-000000000501";
const publicPost = {
  id: postId,
  authorId: teacher.id,
  status: "PUBLISHED",
  hiddenAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
  mocked.insert.mockReturnValue(chain(undefined) as never);
  mocked.update.mockReturnValue(chain([{ authorId: teacher.id }]) as never);
});

describe("reportContent", () => {
  it("speichert eine Meldung", async () => {
    queueSelect([publicPost], [], [{ value: 0 }]);
    await reportContent(
      student,
      { kind: "post", id: postId },
      {
        reason: "MISINFORMATION",
        details: "Quelle fehlt",
      },
    );
    expect(mocked.insert).toHaveBeenCalled();
  });

  it("verbietet das Melden eigener Inhalte", async () => {
    queueSelect([publicPost]);
    await expect(
      reportContent(teacher, { kind: "post", id: postId }, { reason: "SPAM" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("bremst nach zu vielen Meldungen in einer Stunde", async () => {
    queueSelect([publicPost], [], [{ value: reportRateLimit.max }]);
    await expect(
      reportContent(student, { kind: "post", id: postId }, { reason: "SPAM" }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("lässt die zehnte Meldung noch durch", async () => {
    queueSelect([publicPost], [], [{ value: reportRateLimit.max - 1 }]);
    await reportContent(
      student,
      { kind: "post", id: postId },
      { reason: "SPAM" },
    );
    expect(mocked.insert).toHaveBeenCalled();
  });

  it("meldet nicht doppelt", async () => {
    queueSelect([publicPost], [{ id: "schon-da" }]);
    await reportContent(
      student,
      { kind: "post", id: postId },
      { reason: "SPAM" },
    );
    expect(mocked.insert).not.toHaveBeenCalled();
  });
});

describe("decideReport", () => {
  it("ist nur dem Admin erlaubt", async () => {
    await expect(
      decideReport(
        teacher,
        { kind: "post", id: postId },
        { action: "dismiss" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("verlangt beim Ausblenden eine Begründung", async () => {
    queueSelect([publicPost]);
    await expect(
      decideReport(admin, { kind: "post", id: postId }, { action: "hide" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("blendet aus und teilt dem Verfasser die Begründung mit", async () => {
    queueSelect([publicPost]);
    await decideReport(
      admin,
      { kind: "post", id: postId },
      {
        action: "hide",
        reason: "Quelle fehlt",
      },
    );
    expect(vi.mocked(notify)).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: teacher.id,
        type: "CONTENT_HIDDEN",
        detail: "Quelle fehlt",
      }),
    ]);
  });
});

describe("Frage der Woche (Anzeige)", () => {
  const poll = {
    options: [
      { id: "a", text: "Reinheit" },
      { id: "b", text: "Gebet" },
    ],
    correctOptionId: "a",
    explanation: "Ṭahāra = Reinheit",
  };
  const counts = [
    { optionId: "a", value: 3 },
    { optionId: "b", value: 1 },
  ];

  it("verrät vor der eigenen Antwort weder Lösung noch Verteilung", () => {
    const view = viewerPoll(poll, counts, null, false, true);
    expect(view.correctOptionId).toBeNull();
    expect(view.explanation).toBeNull();
    expect(view.options.every((o) => o.percent === null)).toBe(true);
    expect(view.canAnswer).toBe(true);
  });

  it("zeigt nach der Antwort Lösung und Prozente", () => {
    const view = viewerPoll(poll, counts, "b", false, true);
    expect(view.correctOptionId).toBe("a");
    expect(view.options.map((o) => o.percent)).toEqual([75, 25]);
    expect(view.canAnswer).toBe(false);
  });

  it("zeigt dem Verfasser die Ergebnisse immer", () => {
    expect(viewerPoll(poll, counts, null, true, true).resultsVisible).toBe(
      true,
    );
  });
});
