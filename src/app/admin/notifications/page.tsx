import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  User,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin-denied";
import { Crumbs } from "@/components/crumbs";
import { AdminNotificationForm } from "@/components/admin-notification-form";
import { AdminNotificationDelete } from "@/components/admin-notification-delete";
import { ClientDate } from "@/components/client-date";
import { adminListNotifications } from "@/db/queries/notifications";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notifications | Admin",
  description: "Send global announcements or targeted messages to learners.",
};

export default async function AdminNotificationsPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/notifications"));
    return adminDenied();
  }

  const notifications = await adminListNotifications(100);

  return (
    <div className="space-y-8">


      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Notifications" },
            ]}
          />
        }
        id="admin-notifications-title"
        size="work"
        title="Notifications"
        lede="Write to every learner at once, or to one learner by username."
      />

      <div className="grid items-start gap-x-8 gap-y-12 xl:grid-cols-[22rem_minmax(0,1fr)]">
        {/* Compose section: narrower column, history gets more room */}
        <AdminNotificationForm />

        {/* History table section: wider column */}
        <section aria-labelledby="admin-sent-title" className="min-w-0">
          <h2 id="admin-sent-title" className="text-subtitle">
            Sent ({notifications.length})
          </h2>

          {notifications.length ? (
            <div className="mt-3 scroll-cue">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Notification</th>
                    <th scope="col">Sent to</th>
                    <th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications.map((n) => (
                    <tr key={n.id}>
                      <td className="min-w-56">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{n.title}</span>
                          <Badge>{n.type}</Badge>
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</p>
                      </td>
                      <td>
                        <p className="whitespace-nowrap">
                          {n.userId
                            ? n.targetUsername
                              ? `@${n.targetUsername}`
                              : (n.targetName ?? `User #${n.userId}`)
                            : "All learners"}
                          , {n.readCount} read{n.readCount === 1 ? "" : "s"}
                        </p>
                        <p className="whitespace-nowrap text-muted-foreground">
                          <ClientDate stamp={n.createdAt} />
                        </p>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <AdminNotificationDelete id={n.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 py-1 text-base text-muted-foreground">
              Nothing sent yet. Use the form to send the first one.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
