import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminLessonTimers } from "@/components/admin-lesson-timer-toggle";
import { Crumbs } from "@/components/crumbs";
import { ButtonLink, PageHeader } from "@/components/ui";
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
  const [user, off] = await Promise.all([getUserById(userId), lessonTimerOffIds(userId)]);
  if (!user) notFound();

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
      <AdminLessonTimers
        userId={userId}
        initialOffIds={off}
        modules={MODULES.map((m) => ({
          id: m.id,
          title: m.title,
          lessons: m.lessons.map((l) => ({ id: l.id, title: l.title })),
        }))}
      />
    </div>
  );
}
