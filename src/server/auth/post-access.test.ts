import { describe, expect, it } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import {
  canComment,
  canDeleteComment,
  canEditComment,
  canEditPost,
  canInteractWithPost,
  canModeratePosts,
  canModerateThread,
  canPostInSection,
  canReadPostFull,
  canReport,
  canSeeComment,
  canSeePost,
  type PostRef,
} from "@/server/auth/post-access";

const user = (role: CurrentUser["role"], id: string = role): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});
const admin = user("ADMIN");
const author = user("TEACHER", "lehrerin");
const otherTeacher = user("TEACHER", "anderer");
const student = user("STUDENT");

const published: PostRef = {
  authorId: author.id,
  status: "PUBLISHED",
  hiddenAt: null,
};
const draft: PostRef = { ...published, status: "DRAFT" };
const hidden: PostRef = { ...published, hiddenAt: new Date() };

describe("Sichtbarkeit von Beiträgen", () => {
  it("zeigt Besuchern veröffentlichte Beiträge nur als Vorschau", () => {
    expect(canSeePost(null, published)).toBe(true);
    expect(canReadPostFull(null, published)).toBe(false);
  });

  it("zeigt Angemeldeten veröffentlichte Beiträge vollständig", () => {
    expect(canReadPostFull(student, published)).toBe(true);
  });

  it.each([
    ["Entwurf", draft],
    ["ausgeblendet", hidden],
  ])("verbirgt %s vor Besuchern, Studenten und anderen Lehrern", (_l, post) => {
    expect(canSeePost(null, post)).toBe(false);
    expect(canSeePost(student, post)).toBe(false);
    expect(canSeePost(otherTeacher, post)).toBe(false);
    expect(canSeePost(author, post)).toBe(true);
    expect(canSeePost(admin, post)).toBe(true);
  });
});

describe("Bearbeiten und Moderation", () => {
  it("lässt nur Verfasser und Admin bearbeiten", () => {
    expect(canEditPost(author, published)).toBe(true);
    expect(canEditPost(admin, published)).toBe(true);
    expect(canEditPost(otherTeacher, published)).toBe(false);
    expect(canEditPost(student, published)).toBe(false);
  });

  it("nimmt dem Verfasser das Bearbeiten, wenn er kein Lehrer mehr ist", () => {
    expect(canEditPost({ ...author, role: "STUDENT" }, published)).toBe(false);
  });

  it("lässt nur den Admin ausblenden", () => {
    expect(canModeratePosts(admin)).toBe(true);
    expect(canModeratePosts(author)).toBe(false);
  });

  it("erlaubt Reaktionen nur Angemeldeten bei öffentlichen Beiträgen", () => {
    expect(canInteractWithPost(student, published)).toBe(true);
    expect(canInteractWithPost(null, published)).toBe(false);
    expect(canInteractWithPost(student, draft)).toBe(false);
    expect(canInteractWithPost(admin, hidden)).toBe(false);
  });
});

describe("Bereiche zum Veröffentlichen", () => {
  const sections = new Set(["arabisch"]);

  it("erlaubt Lehrern nur Bereiche mit eigenem Kurs", () => {
    expect(canPostInSection(author, "arabisch", sections)).toBe(true);
    expect(canPostInSection(author, "fiqh", sections)).toBe(false);
  });

  it("erlaubt dem Admin jeden Bereich und Studenten keinen", () => {
    expect(canPostInSection(admin, "fiqh", new Set())).toBe(true);
    expect(canPostInSection(student, "arabisch", sections)).toBe(false);
  });
});

describe("Kommentare", () => {
  const comment = {
    authorId: student.id,
    createdAt: new Date(1_000_000),
    hiddenAt: null,
  };
  const window = 5 * 60 * 1000;

  it("lässt nur Angemeldete bei öffentlichen Beiträgen kommentieren", () => {
    expect(canComment(student, published)).toBe(true);
    expect(canComment(null, published)).toBe(false);
    expect(canComment(student, draft)).toBe(false);
  });

  it("erlaubt Bearbeiten nur dem Verfasser und nur 5 Minuten lang", () => {
    expect(canEditComment(student, comment, window, 1_000_000 + window)).toBe(
      true,
    );
    expect(
      canEditComment(student, comment, window, 1_000_000 + window + 1),
    ).toBe(false);
    expect(canEditComment(admin, comment, window, 1_000_000)).toBe(false);
  });

  it("lässt Verfasser, Lehrer des Beitrags und Admin löschen – sonst niemanden", () => {
    expect(canDeleteComment(student, comment, published)).toBe(true);
    expect(canDeleteComment(author, comment, published)).toBe(true);
    expect(canDeleteComment(admin, comment, published)).toBe(true);
    expect(canDeleteComment(otherTeacher, comment, published)).toBe(false);
    expect(
      canDeleteComment(user("STUDENT", "andere"), comment, published),
    ).toBe(false);
  });

  it("erlaubt Medien und „Antwort des Lehrers“ nur Lehrer des Beitrags und Admin", () => {
    expect(canModerateThread(author, published)).toBe(true);
    expect(canModerateThread(admin, published)).toBe(true);
    expect(canModerateThread(otherTeacher, published)).toBe(false);
    expect(canModerateThread(student, published)).toBe(false);
  });

  it("verbirgt ausgeblendete Kommentare vor anderen", () => {
    const hiddenComment = { ...comment, hiddenAt: new Date() };
    expect(canSeeComment(otherTeacher, hiddenComment)).toBe(false);
    expect(canSeeComment(student, hiddenComment)).toBe(true);
    expect(canSeeComment(admin, hiddenComment)).toBe(true);
  });

  it("verbietet das Melden eigener Inhalte und für Besucher", () => {
    expect(canReport(student, author.id)).toBe(true);
    expect(canReport(student, student.id)).toBe(false);
    expect(canReport(null, author.id)).toBe(false);
  });
});
