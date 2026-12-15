import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { Crumbs } from "@/components/crumbs";
import { AdminMessageForm } from "@/components/admin/admin-message-form";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Notifications | Admin",
  description: "Send learners a one-time message.",
};

/**
 * Notifications are one-time messages (migration 0037), the same kind a
 * feedback reply sends: each learner sees one once, in a dialog on their next
 * page. There is no bell, inbox or learner page (owner decision 2026-12-08).
 */
export default async function AdminNotificationsPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/notifications"));
    return adminDenied();
  }

  return (
    <div className="page-stack">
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
        title="Notifications"
        lede="Write to every learner at once, or to one learner by username. Each learner sees the message once, on their next page."
      />
      <AdminMessageForm />
    </div>
  );
}
