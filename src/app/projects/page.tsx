import type { Metadata } from "next";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { JsonLd } from "@/components/json-ld";
import { projectName } from "@/lib/project-name";
import { PROJECT_PREVIEWS } from "@/lib/project-previews";
import { canonicalUrl } from "@/lib/seo";
import { lessonSeoTitle } from "@/lib/lesson-seo";
import { COURSES, LESSONS, getCourse, moduleForLesson } from "@/content";
import { pathForLesson, pathForLessonLab } from "@/lib/routes";

const TITLE = "Python projects for beginners, with step-by-step guides";
const DESCRIPTION =
  "Nine guided Python projects, from a tip calculator and a guessing game to a password generator and a log analyzer. Free, in your browser, no install.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/projects" },
};

/** Project lessons carry the "project-" id prefix; their titles start "Project: ". */
const PROJECT_PREFIX = "project-";

/** Every project lesson, grouped by course in course order, easiest course first. */
function projectsByCourse() {
  const order = new Map(COURSES.map((course, index) => [course.id, index]));
  const groups = new Map<string, { courseName: string; level: string; items: typeof LESSONS }>();
  for (const lesson of LESSONS) {
    if (!lesson.id.startsWith(PROJECT_PREFIX)) continue;
    const course = getCourse(moduleForLesson(lesson.id)?.course ?? "");
    if (!course?.released) continue;
    const group = groups.get(course.id) ?? { courseName: course.name, level: course.badge, items: [] };
    group.items.push(lesson);
    groups.set(course.id, group);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
    .map(([id, group]) => ({ id, ...group }));
}

/** The projects as an ordered list of lessons, in the order the page shows them. */
function projectsJsonLd(groups: ReturnType<typeof projectsByCourse>) {
  const url = canonicalUrl("/projects");
  const items = groups.flatMap((group) => group.items);
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${url}#projects`,
    url,
    name: TITLE,
    numberOfItems: items.length,
    itemListElement: items.map((lesson, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: canonicalUrl(pathForLesson(lesson.id)),
      name: lessonSeoTitle(lesson.id, lesson.title),
    })),
  };
}

export default function ProjectsPage() {
  const groups = projectsByCourse();
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <div className="page-stack">
      <JsonLd data={projectsJsonLd(groups)} />
      <PageHero
        id="projects-title"
        title="Python projects"
        lede={`${total} small programs you build step by step, each with worked code, Lab tasks that check your answer, and a quiz. Pick one that matches the course you are on.`}
      />
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`projects-${group.id}`} className="space-y-3">
          <h2 id={`projects-${group.id}`} className="text-title">
            {group.courseName} <span className="text-base font-normal text-muted-foreground">({group.level})</span>
          </h2>
          <ol className="lines" aria-label={`${group.courseName} projects`}>
            {group.items.map((lesson, index) => (
              <li key={lesson.id} className="line">
                <span className="line-no pl-3" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="grid gap-x-column gap-y-1 py-4 pr-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)_auto] lg:items-baseline">
                  <h3 className="text-subtitle">
                    <Link href={pathForLesson(lesson.id)} className="text-link" data-testid="link-project">
                      {projectName(lesson.title)}
                    </Link>
                  </h3>
                  <div className="space-y-3">
                    <p className="text-base text-muted-foreground">{lesson.summary}</p>
                    {/* What the finished program prints, before you build it (owner 2026-12-20). */}
                    {PROJECT_PREVIEWS[lesson.id] ? (
                      <figure>
                        <pre
                          className="overflow-x-auto rounded-md border border-border bg-code-ground p-3 font-mono text-code text-foreground"
                          role="region"
                          tabIndex={0}
                          aria-label={`What the finished ${projectName(lesson.title).toLowerCase()} prints`}
                          data-testid="project-preview"
                        >
                          {PROJECT_PREVIEWS[lesson.id]}
                        </pre>
                        <figcaption className="mt-1 text-sm text-muted-foreground">One run of the finished program</figcaption>
                      </figure>
                    ) : null}
                  </div>
                  <p className="flex flex-wrap gap-x-3 text-sm tabular-nums text-muted-foreground lg:justify-end">
                    <span>About {lesson.minutes} minutes</span>
                    {lesson.labIndex?.length ? (
                      <Link href={pathForLessonLab(lesson.id)} className="text-link">
                        {lesson.labIndex.length} Lab tasks
                      </Link>
                    ) : null}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
