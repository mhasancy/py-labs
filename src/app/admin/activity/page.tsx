import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Activity, ArrowLeft, ShieldAlert } from "lucide-react";
import { ClientDate } from "@/components/client-date";
import { Crumbs } from "@/components/crumbs";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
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
          <ShieldAlert size={30} className="mx-auto text-warn" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-fg">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const activity = await adminActivity(100);

  return (
    <div className="space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Recent activity" },
        ]}
      />
      <PageHeader
        eyebrow="Audit Logs"
        title="Recent activity"
        lead="Chronological audit log of user logins, lesson completions, quiz submissions, and administrative events."
        actions={
          <ButtonLink href="/admin" variant="outline" data-testid="link-admin">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <Activity size={20} className="text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Audit Event Feed</h2>
            <p className="mt-0.5 text-xs text-muted-fg">
              Displaying the last {activity.length} recorded platform events.
            </p>
          </div>
        </div>

        {activity.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2" role="list">
            {activity.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-bg-subtle/30 px-3.5 py-2.5 transition-colors hover:bg-bg-subtle/60"
              >
                <div className="flex min-w-0 items-center gap-2 truncate">
                  <Badge tone="neutral" className="shrink-0">
                    {event.kind.replace(/-/g, " ")}
                  </Badge>
                  <span className="truncate text-sm font-semibold text-fg">
                    {event.name ?? event.email ?? "System"}
                  </span>
                  {event.detail ? (
                    <span className="truncate text-sm text-muted-fg">
                      {event.detail}
                    </span>
                  ) : null}
                </div>
                <ClientDate
                  stamp={event.createdAt}
                  className="shrink-0 whitespace-nowrap text-xs text-muted-fg"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-fg">
            No activity recorded yet.
          </p>
        )}
      </Card>
    </div>
  );
}
