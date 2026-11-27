import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft, KeyRound, ShieldAlert } from "lucide-react";
import { AdminRecoveryActions } from "@/components/admin-recovery-actions";
import { UserHandle } from "@/components/user-handle";
import { Crumbs } from "@/components/crumbs";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { listAdminRecoveryRequests } from "@/db/queries/auth";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Recovery requests",
  description: "Review supervised MahadiLabs password-reset requests.",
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
    return (
      <Card className="mx-auto max-w-xl p-6 text-center">
        <ShieldAlert size={30} className="mx-auto text-warning-text" />
        <h1 className="mt-4 text-2xl font-semibold">You need an admin account</h1>
      </Card>
    );
  }

  const requests = await listAdminRecoveryRequests();
  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Recovery requests" },
        ]}
      />
      <PageHero
        id="admin-recovery-title"
        size="compact"
        eyebrow="Account safety"
        title="Recovery requests"
        lede="Approve a supervised reset only after confirming the learner’s identity outside MahadiLabs. Approval unlocks a one-time reset in the requesting browser for 24 hours; no code needs to be shared."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full">
            <ArrowLeft size={16} /> Admin console
          </ButtonLink>
        }
      />

      {requests.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {requests.map((request) => (
            <Card
              key={request.id}
              className="p-5 sm:p-6"
              data-testid={`card-recovery-request-${request.id}`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <KeyRound size={17} className="text-primary-text" />
                    <h2 className="font-semibold">{request.name}</h2>
                    <Badge tone={tone(request.status)}>{request.status}</Badge>
                    {!request.active ? <Badge tone="bad">banned</Badge> : null}
                  </div>
                  <div className="mt-1">
                    <UserHandle username={request.username} size="sm" />
                  </div>
                </div>
                <div className="shrink-0 sm:max-w-md">
                  <AdminRecoveryActions
                    requestId={request.id}
                    pendingRequest={request.status === "pending" && Boolean(request.active)}
                  />
                </div>
              </div>

              {/* Dates, full card width */}
              <dl className="mt-4 flex border-t border-border-subtle pt-3 text-xs text-muted-foreground">
                <div className="flex-1">
                  <dt className="font-medium uppercase">Requested</dt>
                  <dd className="mt-0.5 whitespace-nowrap">{dateTime(request.createdAt)}</dd>
                </div>
                <div className="flex-1 text-center">
                  <dt className="font-medium uppercase">Reviewed</dt>
                  <dd className="mt-0.5 whitespace-nowrap">{dateTime(request.reviewedAt)}</dd>
                </div>
                <div className="flex-1 text-right">
                  <dt className="font-medium uppercase">Expires</dt>
                  <dd className="mt-0.5 whitespace-nowrap">{dateTime(request.expiresAt)}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-dashed p-8 text-center">
          <KeyRound size={28} className="mx-auto text-muted-foreground" />
          <h2 className="mt-3 font-semibold">No recovery requests</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Learners who cannot use another recovery method will appear here.
          </p>
        </Card>
      )}
    </div>
  );
}
