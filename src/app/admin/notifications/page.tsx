import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  ShieldAlert,
  Users,
  User,
} from "lucide-react";
import { ButtonLink, Card } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { Crumbs } from "@/components/crumbs";
import { AdminNotificationForm } from "@/components/admin-notification-form";
import { AdminNotificationDelete } from "@/components/admin-notification-delete";
import { ClientDate } from "@/components/client-date";
import { adminListNotifications } from "@/db/queries/notifications";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notification Manager · Admin",
  description: "Send global announcements or targeted messages to learners.",
};

export default async function AdminNotificationsPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/notifications"));
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-6 text-center">
          <ShieldAlert size={30} className="mx-auto text-warning-text" />
          <h1 className="mt-4 text-2xl font-semibold">You need an admin account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const notifications = await adminListNotifications(100);

  return (
    <div className="space-y-8 pb-12">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Notifications" },
        ]}
      />

      <PageHero
        id="admin-notifications-title"
        size="compact"
        eyebrow="Platform Communication"
        title="Notification Manager"
        lede="Broadcast platform updates and feature releases to all learners, or send targeted direct messages."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        {/* Compose section: narrower column, history gets more room */}
        <AdminNotificationForm />

        {/* History table section: wider column */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <BellRing size={17} className="text-primary-text" />
              <h3 className="text-base font-semibold text-foreground">
                Dispatched Notifications ({notifications.length})
              </h3>
            </div>
          </div>

          {notifications.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-xs sm:text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Notification</th>
                    <th className="px-3 py-2.5 font-medium">Audience</th>
                    <th className="px-3 py-2.5 font-medium">Reads</th>
                    <th className="px-3 py-2.5 font-medium">Sent</th>
                    <th className="px-3 py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {notifications.map((n) => (
                    <tr key={n.id} className="hover:bg-muted transition-colors">
                      <td className="px-3 py-3 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{n.title}</span>
                          <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-3xs font-semibold text-primary-text">
                            {n.type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        {n.userId ? (
                          <span className="inline-flex items-center gap-1 text-xs text-foreground">
                            <User size={12} className="text-primary-text" />
                            <span className="font-medium">
                              {n.targetUsername ? `@${n.targetUsername}` : (n.targetName ?? `User #${n.userId}`)}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-success-text font-medium">
                            <Users size={12} />
                            <span>All Learners</span>
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="font-semibold text-foreground tabular-nums">
                          {n.readCount} read{n.readCount === 1 ? "" : "s"}
                        </span>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        <ClientDate stamp={n.createdAt} />
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <AdminNotificationDelete id={n.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No notifications dispatched yet. Use the form to send one!
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
