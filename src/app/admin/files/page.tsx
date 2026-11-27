import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  HardDrive,
  ShieldAlert,
} from "lucide-react";
import { AdminFileActions } from "@/components/admin-file-actions";
import { Crumbs } from "@/components/crumbs";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  Progress,
} from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { adminFiles } from "@/db/queries/admin";
import {
  adminStorageTotals,
  globalStorageStatus,
  storageBackendLabel,
} from "@/db/queries/files";
import { requireAdmin, signInPath } from "@/lib/session";
import { formatBytes } from "@/lib/storage";
import { UserHandle } from "@/components/user-handle";

import { formatDateOnly, formatTimeOnly } from "@/lib/date";

export const metadata: Metadata = {
  title: "Stored files",
  description:
    "Aggregate storage use, Cloudflare R2 safety limits, and files learners explicitly shared with administrators.",
};

const dateLabel = (stamp: number | null) => formatDateOnly(stamp);

export default async function AdminFilesPage() {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin/files"));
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
  const [files, totals, globalStatus] = await Promise.all([
    adminFiles(200),
    adminStorageTotals(),
    globalStorageStatus(),
  ]);

  return (
    <div className="space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Stored files" },
        ]}
      />
      <PageHero
        id="admin-files-title"
        size="compact"
        eyebrow="Platform controls"
        title="Stored files & Storage Quota"
        lede="Monitor instance storage, Cloudflare R2 monthly bandwidth safety limits, and files shared with administrators."
        actions={
          <ButtonLink href="/admin" variant="outline" className="press rounded-full" data-testid="link-admin">
            <ArrowLeft size={16} />
            Admin console
          </ButtonLink>
        }
      />

      <StatStrip
        label="Stored files"
        stats={[
          { label: "Files stored", value: totals.count.toLocaleString() },
          { label: "Active storage", value: formatBytes(totals.bytes) },
          { label: "Shared with admin", value: totals.shared.toLocaleString() },
        ]}
      />

      <div className="space-y-4">
        {/* Cloudflare Storage Shield, compact full-width bar */}
        <Card className="border border-primary-border bg-card px-5 py-4" data-testid="card-storage-quota">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Icon + title + backend */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
                <Cloud size={16} />
              </div>
              <div>
                <h2 className="text-sm font-semibold leading-tight">Cloudflare Storage Shield</h2>
                <p className="text-2xs text-muted-foreground">
                  Backend: <strong className="text-foreground">{storageBackendLabel(globalStatus.backend)}</strong>
                  {process.env.R2_BUCKET_NAME ? ` · ${process.env.R2_BUCKET_NAME}` : ""}
                </p>
                <div className="mt-1">
                  {globalStatus.isExceeded ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2 py-0.5 text-3xs font-semibold text-danger-text">
                      <AlertTriangle size={10} />
                      {globalStatus.isEmergencyPaused ? "Locked" : "Paused"}
                    </span>
                  ) : globalStatus.percentUsed > 85 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-subtle px-2 py-0.5 text-3xs font-semibold text-warning-text">
                      <AlertTriangle size={10} />
                      Warning
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-subtle px-2 py-0.5 text-3xs font-semibold text-success-text">
                      <CheckCircle2 size={10} />
                      Healthy
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quota metrics, inline */}
            <div className="flex flex-1 flex-wrap gap-3 min-w-40">
              <div className="flex-1 min-w-[160px]">
                <QuotaMetric
                  label="Data Volume Lifetime Limit"
                  value={`${globalStatus.activeLabel} / ${globalStatus.maxLabel}`}
                  percent={globalStatus.activePercent}
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <QuotaMetric
                  label="Class A Mutation Operations"
                  value={`${globalStatus.classAOperationsCount.toLocaleString()} / ${globalStatus.classAMaxOps.toLocaleString()}`}
                  percent={globalStatus.classAPercent}
                />
              </div>
            </div>
          </div>

          {globalStatus.pauseReason ? (
            <div className="mt-3 rounded-lg border border-danger-border bg-danger-subtle p-3 text-xs text-danger-text">
              <p className="font-semibold">Upload Protection Active</p>
              <p className="mt-0.5 leading-relaxed text-danger-text">{globalStatus.pauseReason}</p>
            </div>
          ) : null}
        </Card>

        {/* Files table or empty state, full width */}
        {files.length ? (
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <HardDrive size={18} className="text-primary-text" />
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Shared with admin</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Up to 200 recent files whose owners granted administrator access.
                </p>
              </div>
            </div>
            <div className="mt-5 overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">Owner</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">File</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">Kind</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">Size</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">Uploaded</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr
                      key={file.id}
                      className="border-t border-border transition-colors hover:bg-muted"
                      data-testid={`row-admin-file-${file.id}`}
                    >
                      <td className="px-3 py-3 align-middle">
                        <Link
                          href={`/admin/users/${file.userId}`}
                          className="font-medium text-primary-text hover:underline"
                        >
                          {file.userName}
                        </Link>
                        <div className="mt-0.5">
                          <UserHandle username={file.userUsername} email={`user${file.userId}`} size="xs" />
                        </div>
                      </td>
                      <td className="px-3 py-3 align-middle font-medium">
                        <span className="block max-w-[320px] truncate" title={file.name}>
                          {file.name}
                        </span>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <Badge>{file.kind}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 align-middle tabular-nums text-muted-foreground">
                        {formatBytes(file.size)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 align-middle text-muted-foreground">
                        <span className="block tabular-nums">
                          {formatTimeOnly(file.createdAt)}
                        </span>
                        <span className="block tabular-nums">
                          {dateLabel(file.createdAt)}
                        </span>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <a
                            href={`/api/files/${file.id}`}
                            className="text-sm text-primary-text hover:underline"
                            data-testid={`link-admin-download-${file.id}`}
                          >
                            Download
                          </a>
                          <AdminFileActions fileId={file.id} name={file.name} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <EmptyState
            title="No files shared with admin"
            body="Private filenames stay hidden. A file will appear here only after its owner chooses Share with admin."
          />
        )}
      </div>
    </div>
  );
}

function QuotaMetric({
  label,
  value,
  percent,
}: {
  label: string;
  value: string;
  percent: number;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <span className="rounded bg-primary-subtle px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primary-text">
          {percent.toFixed(1)}%
        </span>
      </div>
      <Progress className="mt-2" value={percent} label={`${label} used`} />
      <p className="mt-1.5 inline-block rounded bg-primary-subtle px-1.5 py-0.5 text-2xs tabular-nums text-primary-text">{value}</p>
    </div>
  );
}
