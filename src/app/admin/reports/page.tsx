import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge, EmptyState } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { Crumbs } from "@/components/crumbs";
import { AdminPublicLinkControl, FileModerationControl, FileReportDismissControl } from "@/components/file-report-control";
import { UserHandle } from "@/components/user-handle";
import { fileReportOverview, recentFileReports, listQuarantinedFiles } from "@/db/queries/files";
import { AdminQuarantinedFiles } from "@/components/admin/admin-quarantined-files";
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
    return adminDenied();
  }

  const [reports, overview, quarantinedFiles] = await Promise.all([
    recentFileReports(100),
    fileReportOverview(),
    listQuarantinedFiles(),
  ]);

  return (
    <div className="page-stack">


      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "File safety reports" },
            ]}
          />
        }
        id="admin-reports-title"
        title="File safety reports"
        lede="Reports filed by owners or recipients of a file. Review each concern and restrict access when needed; file contents stay bound to the owner's sharing grants."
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
        <ul className="border-b border-border-subtle">
          {reports.map((report) => (
            <li key={report.id} className="space-y-4 border-t border-border-subtle py-block">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-subtitle">{report.fileName}</h2>
                    <Badge>{report.fileKind}</Badge>
                    {report.resolvedAt ? <Badge tone="good">Reviewed</Badge> : <Badge tone="warn">Open</Badge>}
                    {report.quarantined ? <Badge tone="bad">Quarantined</Badge> : null}
                    {report.publicLinks > 0 ? <Badge tone="warn">Public link</Badge> : null}
                  </div>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    File #{report.fileId}, {formatBytes(report.fileSize)}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  {report.publicLinks > 0 ? <AdminPublicLinkControl fileId={report.fileId} /> : null}
                  {report.resolvedAt ? null : <FileReportDismissControl fileId={report.fileId} />}
                  <FileModerationControl fileId={report.fileId} quarantined={!!report.quarantined} />
                </div>
              </div>

              <blockquote className="max-w-3xl rounded-md border border-border-subtle bg-muted px-4 py-3 text-base">{report.reason}</blockquote>

              <dl className="flex flex-wrap gap-x-column gap-y-3 text-sm">
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Owner</dt>
                  <dd className="font-medium">{report.ownerName}</dd>
                  <dd>
                    <UserHandle username={report.ownerUsername} email={`user${report.ownerId}`} size="xs" />
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Reported by</dt>
                  <dd className="font-medium">{report.reporterName ?? "Unknown reporter"}</dd>
                  <dd>
                    <UserHandle username={report.reporterUsername} size="xs" />
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Reported</dt>
                  <dd className="font-medium tabular-nums">{formatDateOnly(report.createdAt)}</dd>
                  {report.resolvedAt ? (
                    <dd className="text-muted-foreground">Reviewed {formatDateOnly(report.resolvedAt)}</dd>
                  ) : null}
                </div>
              </dl>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No safety reports"
          body="Reports filed by a file owner or recipient will appear here for review. Private file contents are never exposed to administrators."
        />
      )}
    </div>
  );
}
