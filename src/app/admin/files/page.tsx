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
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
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
          <ShieldAlert size={30} className="mx-auto text-warn" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-fg">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }
  const files = await adminFiles(200);
  const totals = await adminStorageTotals();
  const globalStatus = await globalStorageStatus();

  return (
    <div className="space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Stored files" },
        ]}
      />
      <PageHeader
        eyebrow="Platform controls"
        title="Stored files & Storage Quota"
        lead="Monitor instance storage, Cloudflare R2 monthly bandwidth safety limits, and files shared with administrators."
        actions={
          <ButtonLink href="/admin" variant="outline" data-testid="link-admin">
            <ArrowLeft size={16} />
            Admin console
          </ButtonLink>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="Files stored" value={totals.count.toLocaleString()} />
        <Stat label="Active storage" value={formatBytes(totals.bytes)} />
        <Stat label="Shared with admin" value={totals.shared.toLocaleString()} />
      </section>

      <div className="space-y-4">
        {/* Cloudflare Storage Shield — compact full-width bar */}
        <Card className="border border-primary/20 bg-card/60 px-5 py-4" data-testid="card-storage-quota">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Icon + title + backend */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Cloud size={16} />
              </div>
              <div>
                <h2 className="text-sm font-semibold leading-tight">Cloudflare Storage Shield</h2>
                <p className="text-[11px] text-muted-fg">
                  Backend: <strong className="text-fg">{storageBackendLabel(globalStatus.backend)}</strong>
                  {process.env.R2_BUCKET_NAME ? ` · ${process.env.R2_BUCKET_NAME}` : ""}
                </p>
                <div className="mt-1">
                  {globalStatus.isExceeded ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-bad/30 bg-bad/10 px-2 py-0.5 text-[10px] font-semibold text-bad">
                      <AlertTriangle size={10} />
                      {globalStatus.isEmergencyPaused ? "Locked" : "Paused"}
                    </span>
                  ) : globalStatus.percentUsed > 85 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warn/30 bg-warn/10 px-2 py-0.5 text-[10px] font-semibold text-warn">
                      <AlertTriangle size={10} />
                      Warning
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-good/30 bg-good/10 px-2 py-0.5 text-[10px] font-semibold text-good">
                      <CheckCircle2 size={10} />
                      Healthy
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quota metrics — inline */}
            <div className="flex flex-1 flex-wrap gap-3 min-w-0">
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
            <div className="mt-3 rounded-lg border border-bad/30 bg-bad/10 p-3 text-xs text-bad">
              <p className="font-semibold">Upload Protection Active</p>
              <p className="mt-0.5 leading-relaxed text-bad/90">{globalStatus.pauseReason}</p>
            </div>
          ) : null}
        </Card>

        {/* Files table or empty state — full width */}
        {files.length ? (
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <HardDrive size={18} className="text-primary" />
              <div>
                <h2 className="text-xl font-semibold">Shared with admin</h2>
                <p className="mt-1 text-sm text-muted-fg">
                  Up to 200 recent files whose owners granted administrator access.
                </p>
              </div>
            </div>
            <div className="mt-5 overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-bg-subtle/60 text-xs text-muted-fg">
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
                      className="border-t border-border transition-colors hover:bg-bg-subtle/40"
                      data-testid={`row-admin-file-${file.id}`}
                    >
                      <td className="px-3 py-3 align-middle">
                        <Link
                          href={`/admin/users/${file.userId}`}
                          className="font-medium text-primary hover:underline"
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
                      <td className="whitespace-nowrap px-3 py-3 align-middle tabular-nums text-muted-fg">
                        {formatBytes(file.size)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 align-middle text-muted-fg">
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
                            className="text-sm text-primary hover:underline"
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
    <div className="rounded-lg border border-border/70 bg-bg-subtle/40 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-fg">{label}</span>
        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
          {percent.toFixed(1)}%
        </span>
      </div>
      <Progress className="mt-2" value={percent} label={`${label} used`} />
      <p className="mt-1.5 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-[11px] tabular-nums text-primary/80">{value}</p>
    </div>
  );
}
