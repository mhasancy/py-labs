import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Badge, ButtonLink, Card, EmptyState } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { Crumbs } from "@/components/crumbs";
import { FileModerationControl } from "@/components/file-report-control";
import { UserHandle } from "@/components/user-handle";
import { fileReportOverview, recentFileReports, listQuarantinedFiles } from "@/db/queries/files";
import { AdminQuarantinedFiles } from "@/components/admin-quarantined-files";
import { formatDateOnly } from "@/lib/date";
import { requireAdmin, signInPath } from "@/lib/session";
import { formatBytes } from "@/lib/storage";

export const metadata: Metadata = {
  title: "File safety reports",
  description:
    "Review safety reports filed by file owners and recipients and restrict access when needed.",
};

export default async function FileReportsPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/reports"));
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

  const [reports, overview, quarantinedFiles] = await Promise.all([
    recentFileReports(100),
    fileReportOverview(),
    listQuarantinedFiles(),
  ]);

  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "File safety reports" },
        ]}
      />

      <PageHero
        id="admin-reports-title"
        size="compact"
        eyebrow="Moderation"
        title="File safety reports"
        lede="Reports filed by owners or recipients of a file. Review each concern and restrict access when needed; file contents stay bound to the owner's sharing grants."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full" data-testid="link-admin">
            <ArrowLeft size={16} />
            Admin console
          </ButtonLink>
        }
      />

      <StatStrip
        label="File safety reports"
        stats={[
          { label: "Total reports", value: overview.total.toLocaleString() },
          {
            label: "Awaiting review",
            value: overview.open.toLocaleString(),
            hint: overview.open > 0 ? "Needs attention" : "All reviewed",
          },
          { label: "Reported files", value: overview.files.toLocaleString() },
          {
            label: "Quarantined",
            value: overview.quarantined.toLocaleString(),
            hint: "Access blocked",
          },
        ]}
      />

      {/* Quarantined Files Management Section */}
      <AdminQuarantinedFiles initialFiles={quarantinedFiles} />

      {reports.length ? (
        <div className="space-y-4">
          {reports.map((report) => (
            <Card key={report.id} className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-foreground">
                      {report.fileName}
                    </h2>
                    <Badge>{report.fileKind}</Badge>
                    {report.resolvedAt ? (
                      <Badge tone="good">Reviewed</Badge>
                    ) : (
                      <Badge tone="warn">Open</Badge>
                    )}
                    {report.quarantined ? (
                      <Badge tone="bad">Quarantined</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    File #{report.fileId} · {formatBytes(report.fileSize)}
                  </p>
                </div>
                <FileModerationControl
                  fileId={report.fileId}
                  quarantined={!!report.quarantined}
                />
              </div>

              <div className="grid gap-3 border-t border-border pt-3 text-xs sm:grid-cols-3">
                <div className="min-w-0">
                  <span className="text-muted-foreground">Owner</span>
                  <p className="mt-0.5 truncate font-medium text-foreground">
                    {report.ownerName}
                  </p>
                  <UserHandle
                    username={report.ownerUsername}
                    email={`user${report.ownerId}`}
                    size="xs"
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-muted-foreground">Reported by</span>
                  <p className="mt-0.5 truncate font-medium text-foreground">
                    {report.reporterName ?? "Unknown reporter"}
                  </p>
                  <UserHandle username={report.reporterUsername} size="xs" />
                </div>
                <div className="min-w-0">
                  <span className="text-muted-foreground">Reported</span>
                  <p className="mt-0.5 font-medium tabular-nums text-foreground">
                    {formatDateOnly(report.createdAt)}
                  </p>
                  {report.resolvedAt ? (
                    <p className="text-muted-foreground">
                      Reviewed {formatDateOnly(report.resolvedAt)}
                    </p>
                  ) : null}
                </div>
              </div>

              <blockquote className="rounded-lg border border-border bg-muted p-3 text-sm leading-relaxed text-foreground">
                {report.reason}
              </blockquote>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No safety reports"
          body="Reports filed by a file owner or recipient will appear here for review. Private file contents are never exposed to administrators."
        />
      )}
    </div>
  );
}
