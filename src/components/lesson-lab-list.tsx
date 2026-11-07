import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { labTaskProgressId, LAB_TASK_KINDS, MODULES, loadLesson, type LabTaskKind } from "@/content";
import { LAB_KIND_INFO } from "@/lib/lab-kinds";
import type { ProgressSnapshot } from "@/lib/scoring";

/**
 * Lesson Lab menu: lessons that carry Lab tasks, grouped by module, with
 * done/total per lesson and a task-kind filter (`/lab?kind=trace`).
 */
export async function LessonLabList({ kind, progress, signedIn }: { kind?: LabTaskKind; progress: ProgressSnapshot; signedIn: boolean }) {
  const modules = MODULES.map((courseModule) => ({
    courseModule,
    lessons: courseModule.lessons.filter((lesson) => lesson.labKinds.length && (!kind || lesson.labKinds.includes(kind))),
  })).filter((group) => group.lessons.length);
  const present = new Set(MODULES.flatMap((m) => m.lessons.flatMap((l) => l.labKinds)));
  if (!present.size) return null;

  // Task ids are needed for done counts; bodies load only for lessons shown.
  const tasks = new Map<string, string[]>();
  if (signedIn) {
    await Promise.all(
      modules.flatMap((group) => group.lessons).map(async (lesson) => {
        const body = await loadLesson(lesson.id);
        tasks.set(lesson.id, (body?.labTasks ?? []).map((task) => labTaskProgressId(lesson.id, task.id)));
      }),
    );
  }

  const chip = "rounded-full border px-3 py-1 text-sm transition-colors";
  return (
    <section className="space-y-4" aria-labelledby="lesson-labs-heading" id="lesson-labs">
      <div>
        <h2 id="lesson-labs-heading" className="text-xl font-semibold tracking-tight">Lesson Labs</h2>
        <p className="mt-1 text-sm text-muted-foreground">Short tasks of different kinds for one lesson. Pick a kind to filter.</p>
      </div>
      <nav aria-label="Filter by task kind" className="flex flex-wrap gap-2">
        <Link href="/lab#lesson-labs" aria-current={kind ? undefined : "true"} className={`${chip} ${kind ? "border-border" : "border-primary-border bg-primary-subtle text-primary-text"}`}>
          All kinds
        </Link>
        {LAB_TASK_KINDS.filter((k) => present.has(k)).map((k) => (
          <Link key={k} href={`/lab?kind=${k}#lesson-labs`} aria-current={kind === k ? "true" : undefined} className={`${chip} ${kind === k ? "border-primary-border bg-primary-subtle text-primary-text" : "border-border"}`}>
            {LAB_KIND_INFO[k].label}
          </Link>
        ))}
      </nav>
      {modules.length ? (
        modules.map(({ courseModule, lessons }) => (
          <Card key={courseModule.id} className="space-y-3">
            <h3 className="font-semibold">{courseModule.title}</h3>
            <ul className="divide-y divide-border">
              {lessons.map((lesson) => {
                const ids = tasks.get(lesson.id) ?? [];
                const done = ids.filter((id) => progress.exercises[id]?.passed).length;
                return (
                  <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link href={`/lab/${lesson.id}`} className="flex items-center gap-2 hover:text-primary-text hover:underline">
                      {signedIn && ids.length > 0 && done === ids.length ? <CheckCircle2 size={14} className="text-success-text" aria-hidden="true" /> : null}
                      {lesson.title}
                    </Link>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {[...new Set(lesson.labKinds)].map((k) => (
                        <Badge key={k} tone={kind === k ? "primary" : "neutral"} className="text-2xs">{LAB_KIND_INFO[k].label}</Badge>
                      ))}
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {signedIn ? `${done}/${lesson.labKinds.length} done` : `${lesson.labKinds.length} tasks`}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">No lesson has a {kind ? LAB_KIND_INFO[kind].label : ""} task yet.</p>
      )}
    </section>
  );
}
