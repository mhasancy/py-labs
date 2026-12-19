import type { MetadataRoute } from "next";
import { CHEATSHEETS, COURSES, LESSONS, MODULES, REFERENCE, getCourse, moduleForLesson } from "@/content";
import { courseHref, GUIDE_PATH, LABS_PATH, quizzesHref } from "@/lib/course-url";
import { CONTENT_UPDATED } from "@/lib/version";
import {
  pathForCheatSheet,
  pathForLesson,
  pathForLessonLab,
  pathForLessonQuiz,
  pathForModule,
  pathForModuleLab,
} from "@/lib/routes";

// CONTENT_UPDATED is the newest release note's date. A sitemap that says
// every page changed today, on every request, teaches search engines to ignore
// its dates; this one moves only when content ships.

/**
 * Only indexable pages belong here. Exams under /quizzes, the leaderboard and
 * search are noindex (src/lib/seo.ts), and listing a noindex
 * URL sends search engines mixed signals. tests/sitemap.test.ts checks every
 * entry against isNoIndexPath.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.mahadi.net";
  const lastModified = CONTENT_UPDATED;

  // Static core routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/courses`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}${LABS_PATH}`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/playground`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/quizzes`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/reference`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/cheatsheets`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/flashcards`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/projects`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/interview-questions`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/cheatsheets/all`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}${GUIDE_PATH}`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/teachers`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/contact`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${baseUrl}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/terms`, lastModified, changeFrequency: "monthly", priority: 0.6 },
  ];

  // Released course pages (unreleased ids are a 404)
  const courseRoutes: MetadataRoute.Sitemap = COURSES.filter((course) => course.released).map((course) => ({
    url: `${baseUrl}${courseHref(course.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  // Module routes
  const moduleRoutes: MetadataRoute.Sitemap = MODULES.map((mod) => ({
    url: `${baseUrl}${pathForModule(mod.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  // Module Lab routes
  const labRoutes: MetadataRoute.Sitemap = MODULES.map((mod) => ({
    url: `${baseUrl}${pathForModuleLab(mod.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Lesson Lab routes (only lessons with Lab tasks in a released course have a page)
  const lessonLabRoutes: MetadataRoute.Sitemap = LESSONS.filter(
    (lesson) => lesson.labIndex && getCourse(moduleForLesson(lesson.id)?.course ?? "")?.released,
  ).map((lesson) => ({
    url: `${baseUrl}${pathForLessonLab(lesson.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  const released = (courseId: string | undefined) => Boolean(getCourse(courseId ?? "")?.released);

  // Quiz pages: each released course, its modules and every lesson with a quiz.
  // Exams stay out (noindex).
  const quizRoutes: MetadataRoute.Sitemap = [
    ...COURSES.filter((course) => course.released).map((course) => quizzesHref(course.id)),
    ...MODULES.filter((mod) => released(mod.course)).map((mod) => quizzesHref(mod.course, mod.id)),
    ...LESSONS.filter((lesson) => lesson.quizCount > 0 && released(moduleForLesson(lesson.id)?.course)).map((lesson) =>
      pathForLessonQuiz(lesson.id),
    ),
  ].map((path) => ({ url: `${baseUrl}${path}`, lastModified, changeFrequency: "monthly", priority: 0.6 }));

  // Lesson routes
  const lessonRoutes: MetadataRoute.Sitemap = LESSONS.map((lesson) => ({
    url: `${baseUrl}${pathForLesson(lesson.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Cheatsheet routes
  const cheatsheetRoutes: MetadataRoute.Sitemap = CHEATSHEETS.map((sheet) => ({
    url: `${baseUrl}${pathForCheatSheet(sheet.moduleId)}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // Reference category routes
  const referenceCategoryRoutes: MetadataRoute.Sitemap = REFERENCE.map((group) => ({
    url: `${baseUrl}/reference/${group.category}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Reference entry routes
  const referenceRoutes: MetadataRoute.Sitemap = REFERENCE.flatMap((group) =>
    group.entries.map((entry) => ({
      url: `${baseUrl}/reference/${group.category}/${entry.id}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    }))
  );

  return [
    ...staticRoutes,
    ...courseRoutes,
    ...moduleRoutes,
    ...labRoutes,
    ...lessonLabRoutes,
    ...lessonRoutes,
    ...quizRoutes,
    ...cheatsheetRoutes,
    ...referenceCategoryRoutes,
    ...referenceRoutes,
  ];
}
