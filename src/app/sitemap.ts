import type { MetadataRoute } from "next";
import { CHEATSHEETS, COURSES, LESSONS, MODULES, REFERENCE, getCourse, moduleForLesson } from "@/content";
import { courseHref, finalExamHref, GUIDE_PATH, LABS_PATH } from "@/lib/course-url";
import {
  pathForCheatSheet,
  pathForLesson,
  pathForLessonLab,
  pathForLessonQuiz,
  pathForModule,
  pathForModuleExam,
  pathForModuleLab,
} from "@/lib/routes";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.mahadi.net";
  const lastModified = new Date();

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
    { url: `${baseUrl}/leaderboard`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}${GUIDE_PATH}`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/terms`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/search`, lastModified, changeFrequency: "monthly", priority: 0.5 },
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

  // Lesson routes
  const lessonRoutes: MetadataRoute.Sitemap = LESSONS.map((lesson) => ({
    url: `${baseUrl}${pathForLesson(lesson.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Quiz routes
  const quizRoutes: MetadataRoute.Sitemap = LESSONS.map((lesson) => ({
    url: `${baseUrl}${pathForLessonQuiz(lesson.id)}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.6,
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

  // Exam routes
  const examRoutes: MetadataRoute.Sitemap = [
    ...COURSES.filter((course) => course.released).map((course) => ({
      url: `${baseUrl}${finalExamHref(course.id)}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
    ...MODULES.map((mod) => ({
      url: `${baseUrl}${pathForModuleExam(mod.id)}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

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
    ...examRoutes,
  ];
}
