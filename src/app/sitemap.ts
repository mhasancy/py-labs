import type { MetadataRoute } from "next";
import { CHEATSHEETS, COURSES, LESSONS, MODULES, REFERENCE } from "@/content";
import { lessonHref } from "@/lib/lesson-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pylabs.mahadi.net";
  const lastModified = new Date();

  // Static core routes
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/courses`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    ...COURSES.filter((course) => course.released).map((course) => ({
      url: `${baseUrl}/course/${course.id}`, lastModified, changeFrequency: "weekly" as const, priority: 0.9,
    })),
    { url: `${baseUrl}/lab`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/playground`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/quizzes`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/reference`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/cheatsheets`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/flashcards`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/leaderboard`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/docs`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/terms`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/search`, lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];

  // Module routes
  const moduleRoutes: MetadataRoute.Sitemap = MODULES.map((mod) => ({
    url: `${baseUrl}/module/${mod.id}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  // Lab module routes
  const practiceRoutes: MetadataRoute.Sitemap = MODULES.map((mod) => ({
    url: `${baseUrl}/lab/module/${mod.id}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Lesson routes
  const lessonRoutes: MetadataRoute.Sitemap = LESSONS.map((lesson) => ({
    url: `${baseUrl}${lessonHref(lesson.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Quiz routes
  const quizRoutes: MetadataRoute.Sitemap = LESSONS.map((lesson) => ({
    url: `${baseUrl}/quiz/${lesson.id}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Cheatsheet routes
  const cheatsheetRoutes: MetadataRoute.Sitemap = CHEATSHEETS.map((sheet) => ({
    url: `${baseUrl}/cheatsheet/${sheet.moduleId}`,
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
    ...COURSES.filter((course) => course.released).map((course) => ({ url: `${baseUrl}/exam/final/${course.id}`, lastModified, changeFrequency: "monthly" as const, priority: 0.75 })),
    ...MODULES.map((mod) => ({
      url: `${baseUrl}/exam/module/${mod.id}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];

  return [
    ...staticRoutes,
    ...moduleRoutes,
    ...practiceRoutes,
    ...lessonRoutes,
    ...quizRoutes,
    ...cheatsheetRoutes,
    ...referenceCategoryRoutes,
    ...referenceRoutes,
    ...examRoutes,
  ];
}
