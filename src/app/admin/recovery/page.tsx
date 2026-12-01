import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminRecoveryActions } from "@/components/admin-recovery-actions";
import { UserHandle } from "@/components/user-handle";
import { Crumbs } from "@/components/crumbs";
import { Badge, EmptyState } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { adminDenied } from "@/components/admin-denied";
import { listAdminRecoveryRequests } from "@/db/queries/auth";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Recovery requests",
  description: "Review supervised PyLabs password-reset requests.",
};

import { formatDateTime } from "@/lib/date";

const dateTime = (stamp: number | null) => formatDateTime(stamp, "-");

const tone = (status: string): "good" | "warn" | "bad" | "neutral" =>
  status === "approved" || status === "used"
    ? "good"
    : status === "pending"
      ? "warn"
      : status === "rejected"
        ? "bad"
        : "neutral";

export default async function AdminRecoveryPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED") {
      redirect(await signInPath("/admin/recovery"));
    }
    return adminDenied();
  }

  const requests = await listAdminRecoveryRequests();
  return (
    <div className="space-y-8">
      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Recovery requests" },
            ]}
          />
        }
        id="admin-recovery-title"
        size="work"
        title="Recovery requests"
        lede="Approve a supervised reset only after confirming the learner’s identity outside PyLabs. Approval unlocks a one-time reset in the requesting browser for 24 hours; no code needs to be shared."
      />

      {requests.length ? (
        <ul className="border-b border-border-subtle">
          {requests.map((request) => (
            <li
              key={request.id}
              className="grid gap-x-8 gap-y-4 border-t border-border-subtle py-6 lg:grid-cols-[minmax(0,1fr)_auto]"
              data-testid={`card-recovery-request-${request.id}`}
            >
              <div className="min-w-0 space-y-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold tracking-tight">{request.name}</h2>
                    <Badge tone={tone(request.status)}>{request.status}</Badge>
                    {!request.active ? <Badge tone="bad">banned</Badge> : null}
                  </div>
                  <UserHandle username={request.username} size="sm" />
                </div>
                <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                  {[
                    ["Requested", request.createdAt],
                    ["Reviewed", request.reviewedAt],
                    ["Expires", request.expiresAt],
                  ].map(([label, stamp]) => (
                    <div key={label as string}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="whitespace-nowrap tabular-nums">{dateTime(stamp as number | null)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="lg:max-w-md">
                <AdminRecoveryActions
                  requestId={request.id}
                  pendingRequest={request.status === "pending" && Boolean(request.active)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No recovery requests"
          body="Learners who cannot use another recovery method will appear here."
        />
      )}
    </div>
  );
}
