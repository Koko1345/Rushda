import { describe, expect, it } from "vitest";
import {
  canEditCourseContent,
  canManageStructure,
  canReadFullLesson,
  canViewCourse,
  canViewLesson,
} from "@/server/auth/content-access";
import type { CurrentUser } from "@/server/auth/permissions";

const user = (role: CurrentUser["role"], id: string = role): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});

const visitor = null;
const student = user("STUDENT");
const admin = user("ADMIN");
const teacherA = user("TEACHER", "teacher-a");

const courseA = { id: "course-a", published: true };
const draftCourseA = { id: "course-a", published: false };
const draftCourseB = { id: "course-b", published: false };

const none = new Set<string>();
// teacherA ist Kurs A zugewiesen (nicht B).
const assignedA = new Set(["course-a"]);

const published = { published: true, freePreview: false };
const draft = { published: false, freePreview: false };
const preview = { published: true, freePreview: true };

describe("canViewCourse", () => {
  it.each([
    ["Besucher", visitor, none],
    ["Student", student, none],
    ["Lehrer", teacherA, assignedA],
    ["Admin", admin, none],
  ] as const)("%s sieht veröffentlichte Kurse", (_label, actor, assigned) => {
    expect(canViewCourse(actor, courseA, assigned)).toBe(true);
  });

  it("Besucher und Studenten sehen keine unveröffentlichten Kurse", () => {
    expect(canViewCourse(visitor, draftCourseA, none)).toBe(false);
    expect(canViewCourse(student, draftCourseA, none)).toBe(false);
  });

  it("ein Lehrer sieht Unveröffentlichtes nur in seinen Kursen", () => {
    expect(canViewCourse(teacherA, draftCourseA, assignedA)).toBe(true);
    expect(canViewCourse(teacherA, draftCourseB, assignedA)).toBe(false);
  });

  it("ein Admin sieht alles", () => {
    expect(canViewCourse(admin, draftCourseB, none)).toBe(true);
  });

  it("ein Student mit (fälschlich) gesetzter Zuweisung sieht trotzdem nichts Unveröffentlichtes", () => {
    expect(canViewCourse(student, draftCourseA, assignedA)).toBe(false);
  });
});

describe("canViewLesson", () => {
  it("Studenten sehen nur veröffentlichte Lektionen in veröffentlichten Kursen", () => {
    expect(canViewLesson(student, courseA, published, none)).toBe(true);
    expect(canViewLesson(student, courseA, draft, none)).toBe(false);
    expect(canViewLesson(student, draftCourseA, published, none)).toBe(false);
  });

  it("Besucher sehen veröffentlichte Lektionen (zumindest den Titel)", () => {
    expect(canViewLesson(visitor, courseA, published, none)).toBe(true);
    expect(canViewLesson(visitor, courseA, draft, none)).toBe(false);
  });

  it("ein Lehrer sieht Entwürfe nur in seinen Kursen", () => {
    expect(canViewLesson(teacherA, draftCourseA, draft, assignedA)).toBe(true);
    expect(canViewLesson(teacherA, draftCourseB, draft, assignedA)).toBe(false);
    expect(
      canViewLesson(
        teacherA,
        { id: "course-b", published: true },
        draft,
        assignedA,
      ),
    ).toBe(false);
  });

  it("ein Admin sieht alle Lektionen", () => {
    expect(canViewLesson(admin, draftCourseB, draft, none)).toBe(true);
  });
});

describe("canReadFullLesson", () => {
  it("Besucher lesen nur Probelektionen vollständig", () => {
    expect(canReadFullLesson(visitor, preview)).toBe(true);
    expect(canReadFullLesson(visitor, published)).toBe(false);
  });

  it("angemeldete Nutzer lesen jede sichtbare Lektion vollständig", () => {
    expect(canReadFullLesson(student, published)).toBe(true);
    expect(canReadFullLesson(teacherA, draft)).toBe(true);
  });
});

describe("canEditCourseContent", () => {
  it("nur Admin und zugewiesene Lehrer dürfen Lektionen bearbeiten", () => {
    expect(canEditCourseContent(admin, "course-b", none)).toBe(true);
    expect(canEditCourseContent(teacherA, "course-a", assignedA)).toBe(true);
    expect(canEditCourseContent(teacherA, "course-b", assignedA)).toBe(false);
    expect(canEditCourseContent(student, "course-a", assignedA)).toBe(false);
    expect(canEditCourseContent(visitor, "course-a", none)).toBe(false);
  });
});

describe("canManageStructure", () => {
  it("nur ein Admin verwaltet Bereiche und Kurse", () => {
    expect(canManageStructure(admin)).toBe(true);
    expect(canManageStructure(teacherA)).toBe(false);
    expect(canManageStructure(student)).toBe(false);
    expect(canManageStructure(visitor)).toBe(false);
  });
});
