import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  ExternalLink,
  ShieldAlert,
  Users,
  User,
} from "lucide-react";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { Crumbs } from "@/components/crumbs";
import { AdminNotificationForm } from "@/components/admin-notification-form";
import { AdminNotificationDelete } from "@/components/admin-notification-delete";
import { ClientDate } from "@/components/client-date";
import { adminListNotifications } from "@/lib/queries";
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
          <ShieldAlert size={30} className="mx-auto text-warn" />
          <h1 className="mt-4 text-2xl font-semibold">You need an admin account</h1>
          <p className="mt-2 text-sm text-muted-fg">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }

  const notifications = await adminListNotifications(100);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Notifications" },
        ]}
      />

      <PageHeader
        eyebrow="Platform Communication"
        title="Notification Manager"
        lead="Broadcast platform updates and feature releases to all learners, or send targeted direct messages."
        actions={
          <ButtonLink href="/admin" variant="outline">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Form section */}
        <div className="lg:col-span-1">
          <AdminNotificationForm />
        </div>

        {/* History table section */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <BellRing size={17} className="text-primary" />
                <h3 className="text-base font-semibold text-fg">
                  Dispatched Notifications ({notifications.length})
                </h3>
              </div>
            </div>

            {notifications.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-xs sm:text-sm">
                  <thead className="bg-bg-subtle text-xs text-muted-fg">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Notification</th>
                      <th className="px-3 py-2.5 font-medium">Audience</th>
                      <th className="px-3 py-2.5 font-medium">Reads</th>
                      <th className="px-3 py-2.5 font-medium">Sent</th>
                      <th className="px-3 py-2.5 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {notifications.map((n) => (
                      <tr key={n.id} className="hover:bg-bg-subtle/50 transition-colors">
                        <td className="px-3 py-3 max-w-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-fg truncate">
                              {n.title}
                            </span>
                            <Badge tone={n.type === "update" ? "primary" : "neutral"}>
                              {n.type}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-fg line-clamp-2">
                            {n.message}
                          </p>
                          {n.link ? (
                            <Link
                              href={n.link}
                              target="_blank"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                            >
                              <span>{n.link}</span>
                              <ExternalLink size={10} />
                            </Link>
                          ) : null}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {n.userId ? (
                            <span className="inline-flex items-center gap-1 text-xs text-fg">
                              <User size={13} className="text-primary" />
                              <span>{n.targetName ?? `User #${n.userId}`}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-good font-medium">
                              <Users size={13} />
                              <span>All Learners</span>
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap tabular-nums text-xs">
                          <span className="rounded bg-bg-subtle px-2 py-0.5 font-medium text-fg">
                            {n.readCount} read
                          </span>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-fg">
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
              <div className="p-8 text-center text-xs text-muted-fg">
                No notifications dispatched yet. Use the form to send one!
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
