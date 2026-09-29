import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminLessonTimerToggle } from "@/components/admin-lesson-timer-toggle";
import { Crumbs } from "@/components/crumbs";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { MODULES } from "@/content";
import { getUserById } from "@/db/queries/users";
import { lessonTimerOffIds } from "@/db/queries/learning";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = {
  title: "Lesson timers",
  description: "Turn a learner's study timer on or off for each lesson.",
};

export default async function AdminLessonTimersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(`/signin?next=/admin/users/${id}/timers`);
    notFound();
  }
  const userId = Number(id);
  if (!Number.isInteger(userId)) notFound();
  const user = await getUserById(userId);
  if (!user) notFound();
  const off = new Set(await lessonTimerOffIds(userId));

  return (
    <div className="w-full space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learners", href: "/admin/learners" },
          { label: user.name, href: `/admin/users/${userId}` },
          { label: "Lesson timers" },
        ]}
      />
      <PageHeader
        eyebrow="Learner detail"
        title={`Lesson timers: ${user.name}`}
        lead="Timer off: the learner skips the study wait and the quiz opens, but completing that lesson earns no lesson XP."
        actions={
          <ButtonLink href={`/admin/users/${userId}`} variant="outline">
            <ArrowLeft size={16} />
            Learner
          </ButtonLink>
        }
      />
      {MODULES.map((courseModule) => (
        <Card key={courseModule.id} className="min-w-0 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{courseModule.title}</h2>
          <ul className="mt-3 divide-y divide-border" role="list">
            {courseModule.lessons.map((lesson) => (
              <li key={lesson.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate text-sm">{lesson.title}</span>
                <AdminLessonTimerToggle
                  userId={userId}
                  lessonId={lesson.id}
                  lessonTitle={lesson.title}
                  initialOn={!off.has(lesson.id)}
                />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
