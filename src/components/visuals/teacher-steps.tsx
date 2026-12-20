import { ListChecks, Share2, UserPlus, Users, type LucideIcon } from "lucide-react";

/**
 * The four steps a teacher takes, as a row of numbered stops with an icon each
 * (owner 2026-12-20, feature visibility plan). The words match the numbered
 * list on /teachers, which keeps the link to sign up.
 */
const STEPS: readonly { icon: LucideIcon; title: string; body: string }[] = [
  { icon: UserPlus, title: "Create a free ID", body: "No email address and no card." },
  { icon: Users, title: "Make a class", body: "Open Classes, type a name, press Create." },
  { icon: Share2, title: "Share the code", body: "Learners type it in Classes and press Join." },
  { icon: ListChecks, title: "Follow progress", body: "Lessons, quiz scores and Lab tasks for each learner." },
];

export function TeacherSteps() {
  return (
    <ol className="grid gap-x-column gap-y-block sm:grid-cols-2 lg:grid-cols-4" aria-label="How a class works, in four steps" data-testid="teacher-steps">
      {STEPS.map(({ icon: Icon, title, body }, index) => (
        <li key={title} className="space-y-2 border-t-2 border-primary pt-3">
          <p className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">
              {index + 1}
            </span>
            <Icon aria-hidden="true" className="size-5 text-primary-text" />
          </p>
          <h3 className="text-item">{title}</h3>
          <p className="text-base text-muted-foreground">{body}</p>
        </li>
      ))}
    </ol>
  );
}
