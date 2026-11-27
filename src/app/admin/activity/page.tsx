import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Activity, ArrowLeft, ShieldAlert } from "lucide-react";
import { ClientDate } from "@/components/client-date";
import { Crumbs } from "@/components/crumbs";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { PageHero, Window } from "@/components/run-it";
import { adminActivity } from "@/db/queries/admin";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Recent activity",
  description: "Chronological audit log of user and administrator events.",
};

export default async function AdminActivityPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/activity"));
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-6 text-center">
          <ShieldAlert size={30} className="mx-auto text-warning-text" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const activity = await adminActivity(100);

  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Recent activity" },
        ]}
      />
      <PageHero
        id="admin-activity-title"
        size="compact"
        eyebrow="Audit Logs"
        title="Recent activity"
        lede="Chronological audit log of user logins, lesson completions, quiz submissions, and administrative events."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full" data-testid="link-admin">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <Window
        label="audit event feed"
        status={
          <span className="flex items-center gap-1.5">
            <Activity size={14} aria-hidden="true" className="text-primary-text" />
            <span className="font-mono tabular-nums">{activity.length}</span>
          </span>
        }
        className="min-w-0"
      >
        <h2 className="text-lg font-semibold tracking-tight">Audit Event Feed</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Displaying the last {activity.length} recorded platform events.
        </p>

        {activity.length ? (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2" role="list">
            {activity.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-muted px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2 truncate">
                  <Badge tone="neutral" className="shrink-0">
                    {event.kind.replace(/-/g, " ")}
                  </Badge>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {event.name ?? event.email ?? "System"}
                  </span>
                  {event.detail ? (
                    <span className="truncate text-sm text-muted-foreground">
                      {event.detail}
                    </span>
                  ) : null}
                </div>
                <ClientDate
                  stamp={event.createdAt}
                  className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No activity recorded yet.
          </p>
        )}
      </Window>
    </div>
  );
}
