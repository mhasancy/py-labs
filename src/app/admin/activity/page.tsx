import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClientDate } from "@/components/client-date";
import { Crumbs } from "@/components/crumbs";
import { EmptyState } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { adminActivity } from "@/db/queries/admin";
import Link from "@/components/link";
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
    return adminDenied();
  }

  const activity = await adminActivity(100);

  return (
    <div className="page-stack">
      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Recent activity" },
            ]}
          />
        }
        id="admin-activity-title"
        title="Recent activity"
        lede="Sign-ins, lesson completions, quiz results and admin actions, newest first."
      />

      {activity.length ? (
        <section aria-labelledby="admin-activity-feed">
          <h2 id="admin-activity-feed" className="text-title">
            Audit log
          </h2>
          <p className="text-base text-muted-foreground">
            The last {activity.length} recorded {activity.length === 1 ? "event" : "events"}, newest first.
          </p>
          <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-activity-feed">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="row-head">Who</th>
                  <th scope="col">What</th>
                  <th scope="col">Detail</th>
                  <th scope="col" className="text-right">When</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((event) => (
                  <tr key={event.id}>
                    <td className="row-head font-medium whitespace-nowrap">
                      {event.userId ? (
                        <Link href={`/admin/users/${event.userId}`} className="text-link">
                          {event.name ?? event.email ?? `Learner ${event.userId}`}
                        </Link>
                      ) : (
                        (event.name ?? event.email ?? "System")
                      )}
                    </td>
                    <td className="whitespace-nowrap">{event.kind.replace(/-/g, " ")}</td>
                    <td className="w-full text-muted-foreground">{event.detail}</td>
                    <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                      <ClientDate stamp={event.createdAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState title="No activity recorded yet" body="Sign-ins, lesson completions, quizzes and admin actions will appear here." />
      )}
    </div>
  );
}
