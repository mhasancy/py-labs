import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { Button } from "@/components/ui";
import { CreateClassForm, JoinClassForm } from "@/components/class-forms";
import { leaveClassAction } from "@/app/actions/classes";
import { CLASS_NAME_MAX, MAX_CLASS_MEMBERS, listLearnerClasses, listTeacherClasses } from "@/db/queries/classes";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Classes",
  description: "Join a class with a code, or make one and follow your learners' progress.",
};

export default async function ClassesPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/classes"));

  const [joined, teaching] = await Promise.all([listLearnerClasses(user.id), listTeacherClasses(user.id)]);

  return (
    <div className="page-stack">
      <PageHero
        id="classes-title"
        title="Classes"
        lede={<p>Join your teacher&apos;s class with its code, or make a class and share its code with your learners. Open a class to see the files, code and notes shared with it.</p>}
      />

      <ClassSection id="classes-joined" title="Classes you are in">
        {joined.length ? (
          <ul className="divide-y divide-border-subtle" data-testid="list-joined-classes">
            {joined.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <Link href={`/classes/${item.id}`} className="text-item text-link" data-testid={`link-joined-class-${item.id}`}>
                    {item.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">Teacher: {item.teacherName}</p>
                </div>
                <form action={leaveClassAction}>
                  <input type="hidden" name="classId" value={item.id} />
                  <Button type="submit" size="sm" variant="ghost" data-testid={`button-leave-class-${item.id}`}>
                    Leave
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted-foreground">You are not in a class yet.</p>
        )}
        <JoinClassForm />
      </ClassSection>

      <ClassSection id="classes-teaching" title="Classes you teach">
        <p className="text-base text-muted-foreground">
          A class holds up to {MAX_CLASS_MEMBERS} learners. You see their completed lessons and best quiz scores. You see their code, notes or files only when they share them with the class.
        </p>
        {teaching.length ? (
          <ul className="divide-y divide-border-subtle" data-testid="list-teaching-classes">
            {teaching.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <Link href={`/classes/${item.id}`} className="text-item text-link">
                    {item.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {item.members} {item.members === 1 ? "learner" : "learners"}
                  </p>
                </div>
                <p className="font-mono text-sm" data-testid={`text-class-code-${item.id}`}>
                  {item.code}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        <CreateClassForm maxLength={CLASS_NAME_MAX} />
      </ClassSection>
    </div>
  );
}

function ClassSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-block">
      <h2 id={id} className="text-title">
        {title}
      </h2>
      {children}
    </section>
  );
}
