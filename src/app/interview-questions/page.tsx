import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { InterviewPractice } from "@/components/interview-practice";
import { JsonLd } from "@/components/json-ld";
import { PageHero } from "@/components/run-it";
import { inlineCode } from "@/components/lesson/text";
import { COURSES, courseModules, loadLesson } from "@/content";
import { canonicalUrl } from "@/lib/seo";
import { pathForLesson } from "@/lib/routes";

const PATH = "/interview-questions";
const TITLE = "Python interview questions and answers, by topic";
const DESCRIPTION =
  "Short answers to the Python questions beginners and interviewers ask most, from variables and loops to classes, files and testing. Each links to a free lesson.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: PATH },
};

type Item = { question: string; answer: string };
type Topic = { lessonId: string; title: string; items: Item[] };
type Group = { courseId: string; courseName: string; level: string; topics: Topic[] };

/**
 * Built from the "Common questions" each lesson already shows, so every answer
 * here is one a learner can also read in context. Quiz questions are not used:
 * their answers are graded on the server and never reach a page.
 */
async function questionsByCourse(): Promise<Group[]> {
  const groups: Group[] = [];
  for (const course of COURSES) {
    if (!course.released) continue;
    const topics: Topic[] = [];
    for (const courseModule of courseModules(course.id)) {
      for (const meta of courseModule.lessons) {
        const lesson = await loadLesson(meta.id);
        const items = (lesson?.enriched?.faq ?? []).filter((item) => item.question?.trim() && item.answer?.trim());
        if (items.length) topics.push({ lessonId: meta.id, title: meta.title, items });
      }
    }
    if (topics.length) groups.push({ courseId: course.id, courseName: course.name, level: course.badge, topics });
  }
  return groups;
}

/** Plain text for structured data: drop the backticks the page renders as code. */
const plain = (text: string) => text.replace(/`([^`]+)`/g, "$1");

export default async function InterviewQuestionsPage() {
  const groups = await questionsByCourse();
  const all = groups.flatMap((group) => group.topics.flatMap((topic) => topic.items));
  const structured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${canonicalUrl(PATH)}#faq`,
    name: TITLE,
    mainEntity: all.map((item) => ({
      "@type": "Question",
      name: plain(item.question),
      acceptedAnswer: { "@type": "Answer", text: plain(item.answer) },
    })),
  };

  return (
    <div className="page-stack">
      <JsonLd data={structured} />
      <PageHero
        id="interview-title"
        title="Python interview questions"
        lede={`${all.length} questions with short answers, grouped by topic in course order. Each topic links to its free lesson, with runnable examples, Lab tasks and a quiz.`}
      />
      <nav aria-label="Jump to a course" className="flex flex-wrap gap-2" data-testid="interview-jump">
        {groups.map((group) => (
          <a
            key={group.courseId}
            href={`#interview-${group.courseId}`}
            className="tap inline-flex min-h-10 items-center rounded-md border border-input px-3 text-sm font-semibold hover:border-foreground hover:bg-muted"
          >
            {group.courseName}
            <span className="ml-2 font-normal tabular-nums text-muted-foreground">
              {group.topics.reduce((total, topic) => total + topic.items.length, 0)}
            </span>
          </a>
        ))}
      </nav>
      <InterviewPractice total={all.length} />
      <div id="interview-list" className="space-y-section">
        {groups.map((group) => (
          <section key={group.courseId} aria-labelledby={`interview-${group.courseId}`} className="scroll-mt-20 space-y-block">
            <h2 id={`interview-${group.courseId}`} className="scroll-mt-20 text-title">
              {group.courseName} <span className="text-base font-normal text-muted-foreground">({group.level})</span>
            </h2>
            {group.topics.map((topic) => (
              <section key={topic.lessonId} aria-labelledby={`interview-${topic.lessonId}`} className="space-y-3">
                <h3 id={`interview-${topic.lessonId}`} className="text-subtitle">
                  <Link href={pathForLesson(topic.lessonId)} className="text-link" data-testid="link-interview-lesson">
                    {topic.title}
                  </Link>
                </h3>
                <div className="measure space-y-2">
                  {topic.items.map((item, index) => (
                    // Open by default, so the answer is in view without script; practice mode closes them.
                    <details key={index} open className="group border-b border-border-subtle pb-2" data-interview-item>
                      <summary className="flex min-h-10 cursor-pointer list-none items-start gap-2 rounded-md text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
                        <ChevronRight
                          aria-hidden="true"
                          className="mt-1 size-4 shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90"
                        />
                        {item.question}
                      </summary>
                      <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2">
                        <p className="col-start-2 text-base text-muted-foreground">{inlineCode(item.answer)}</p>
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
