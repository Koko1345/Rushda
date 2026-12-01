import "server-only";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { canViewCourse } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { canWritePosts } from "@/server/auth/post-access";
import { db } from "@/server/db";
import {
  courses,
  courseTeachers,
  follows,
  posts,
  sections,
  teacherProfiles,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { resolveSlug } from "@/server/services/slugs";
import {
  type TeacherChannel,
  teacherBioSchema,
  toggleSchema,
} from "@/shared/schemas/posts";

// Lehrer-Kanäle: öffentliches Profil (/lehrer/<slug>) mit Kurzbeschreibung,
// Kursen und Beiträgen – und "Folgen".

const channelNotFound = "Diesen Kanal gibt es nicht.";

async function slugTaken(slug: string) {
  const rows = await db
    .select({ userId: teacherProfiles.userId })
    .from(teacherProfiles)
    .where(eq(teacherProfiles.slug, slug));
  return rows.length > 0;
}

/**
 * Sorgt dafür, dass ein Lehrer/Admin ein Kanal-Profil hat (beim ersten Beitrag
 * oder beim Bearbeiten der Kurzbeschreibung). Der Slug entsteht aus dem Namen.
 */
export async function ensureTeacherProfile(user: CurrentUser) {
  const [existing] = await db
    .select({ slug: teacherProfiles.slug, bio: teacherProfiles.bio })
    .from(teacherProfiles)
    .where(eq(teacherProfiles.userId, user.id));
  if (existing) {
    return existing;
  }
  // Namen ohne lateinische Buchstaben → "lehrer-2" usw.
  const base = /[a-z0-9]/i.test(user.name) ? user.name : "lehrer";
  const slug = await resolveSlug("", base, slugTaken);
  await db
    .insert(teacherProfiles)
    .values({ userId: user.id, slug })
    .onConflictDoNothing({ target: teacherProfiles.userId });
  const [created] = await db
    .select({ slug: teacherProfiles.slug, bio: teacherProfiles.bio })
    .from(teacherProfiles)
    .where(eq(teacherProfiles.userId, user.id));
  return created!;
}

/** Eigenes Kanal-Profil (Lehrer/Admin). */
export async function getMyTeacherProfile(actor: CurrentUser | null) {
  const user = requireUser(actor);
  if (!canWritePosts(user)) {
    throw new ForbiddenError();
  }
  return ensureTeacherProfile(user);
}

export async function updateMyBio(actor: CurrentUser | null, bio: unknown) {
  const user = requireUser(actor);
  if (!canWritePosts(user)) {
    throw new ForbiddenError();
  }
  const value = parseInput(teacherBioSchema, bio);
  await ensureTeacherProfile(user);
  await db
    .update(teacherProfiles)
    .set({ bio: value })
    .where(eq(teacherProfiles.userId, user.id));
}

/** Profil + Nutzer zu einem Slug – oder "gibt es nicht". */
async function loadChannelOwner(slug: string) {
  const [row] = await db
    .select({
      userId: teacherProfiles.userId,
      slug: teacherProfiles.slug,
      bio: teacherProfiles.bio,
      name: users.name,
    })
    .from(teacherProfiles)
    .innerJoin(users, eq(teacherProfiles.userId, users.id))
    .where(eq(teacherProfiles.slug, slug));
  if (!row) {
    throw new NotFoundError(channelNotFound);
  }
  return row;
}

export async function getTeacherChannel(
  actor: CurrentUser | null,
  slug: string,
): Promise<TeacherChannel & { userId: string }> {
  const owner = await loadChannelOwner(slug);
  const assigned = await getAssignedCourseIds(actor);

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      published: courses.published,
      section: { slug: sections.slug, title: sections.title },
    })
    .from(courseTeachers)
    .innerJoin(courses, eq(courseTeachers.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(courseTeachers.userId, owner.userId))
    .orderBy(asc(sections.sortOrder), asc(courses.sortOrder));

  const [postCount] = await db
    .select({ value: count() })
    .from(posts)
    .where(
      and(eq(posts.authorId, owner.userId), eq(posts.status, "PUBLISHED")),
    );
  const [followerCount] = await db
    .select({ value: count() })
    .from(follows)
    .where(eq(follows.teacherId, owner.userId));
  const followedByMe = actor
    ? (
        await db
          .select({ id: follows.followerId })
          .from(follows)
          .where(
            and(
              eq(follows.followerId, actor.id),
              eq(follows.teacherId, owner.userId),
            ),
          )
      ).length > 0
    : false;

  const isMe = actor?.id === owner.userId;
  return {
    userId: owner.userId,
    name: owner.name,
    slug: owner.slug,
    bio: owner.bio,
    courses: courseRows
      .filter((course) => canViewCourse(actor, course, assigned))
      .map((course) => ({
        title: course.title,
        href: `/bereiche/${course.section.slug}/${course.slug}`,
        section: course.section.title,
      })),
    postCount: postCount?.value ?? 0,
    followerCount: followerCount?.value ?? 0,
    followedByMe,
    canFollow: actor !== null && !isMe,
    isMe,
  };
}

/** Einem Kanal folgen oder entfolgen (idempotent). */
export async function setFollow(
  actor: CurrentUser | null,
  slug: string,
  following: unknown,
) {
  const user = requireUser(actor);
  const value = parseInput(toggleSchema, following);
  const owner = await loadChannelOwner(slug);
  if (owner.userId === user.id) {
    throw new ConflictError("Du kannst dir nicht selbst folgen.");
  }
  if (value) {
    await db
      .insert(follows)
      .values({ followerId: user.id, teacherId: owner.userId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, user.id),
          eq(follows.teacherId, owner.userId),
        ),
      );
  }
}

/** Bereiche, in denen ein Lehrer einen Kurs hat (dort darf er posten). */
export async function teacherSectionIds(
  actor: CurrentUser,
): Promise<Set<string>> {
  if (actor.role !== "TEACHER") {
    return new Set();
  }
  const assigned = await getAssignedCourseIds(actor);
  if (assigned.size === 0) {
    return new Set();
  }
  const rows = await db
    .select({ sectionId: courses.sectionId })
    .from(courses)
    .where(inArray(courses.id, [...assigned]));
  return new Set(rows.map((row) => row.sectionId));
}
