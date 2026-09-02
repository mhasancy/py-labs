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
  Timer,
} from "lucide-react";
import { AdminFileActions } from "@/components/admin-file-actions";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import {
  adminFiles,
  adminStorageTotals,
  globalStorageStatus,
} from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";
import { formatBytes } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Stored files",
  description:
    "Aggregate storage use, Cloudflare R2 safety limits, and files learners explicitly shared with administrators.",
};

const dateLabel = (stamp: number | null) =>
  stamp
    ? new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(stamp))
    : "Never";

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
    <div className="space-y-8">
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

      <Card className="space-y-5 border border-primary/20 bg-card/60 p-5 sm:p-6" data-testid="card-storage-quota">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Cloud size={20} />
            </div>
            <div>
              <h2 className="text-base font-semibold">Cloudflare Zero-Cost Storage Shield</h2>
              <p className="text-xs text-muted-fg">
                Backend: <strong className="text-fg">{globalStatus.backend === "cloudflare-r2" ? "Cloudflare R2" : "Local Disk"}</strong>
                {process.env.R2_BUCKET_NAME ? ` · Bucket: ${process.env.R2_BUCKET_NAME}` : ""}
              </p>
            </div>
          </div>
          {globalStatus.isExceeded ? (
            <span className="flex items-center gap-1.5 rounded-full border border-bad/30 bg-bad/10 px-3 py-1 text-xs font-semibold text-bad">
              <AlertTriangle size={13} />
              {globalStatus.isEmergencyPaused ? "Manual Emergency Lock" : "Uploads Paused (Cap Reached)"}
            </span>
          ) : globalStatus.percentUsed > 85 ? (
            <span className="flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn/10 px-3 py-1 text-xs font-semibold text-warn">
              <AlertTriangle size={13} />
              Warning ({globalStatus.percentUsed.toFixed(1)}% Used)
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full border border-good/30 bg-good/10 px-3 py-1 text-xs font-semibold text-good">
              <CheckCircle2 size={13} />
              Healthy ({globalStatus.percentUsed.toFixed(1)}% Used)
            </span>
          )}
        </div>

        {globalStatus.pauseReason ? (
          <div className="rounded-lg border border-bad/30 bg-bad/10 p-3 text-xs text-bad">
            <p className="font-semibold">Upload Protection Active</p>
            <p className="mt-0.5 leading-relaxed text-bad/90">{globalStatus.pauseReason}</p>
          </div>
        ) : null}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Monthly Data Volume (9.8 GB Free Tier Buffer)</span>
              <span className="tabular-nums text-muted-fg">
                {globalStatus.monthlyLabel} / {globalStatus.maxLabel} ({globalStatus.percentUsed.toFixed(1)}%)
              </span>
            </div>
            <Progress value={globalStatus.percentUsed} label="Monthly quota used" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium">
              <span>Class A Mutation Operations (1,000,000 Free Cap)</span>
              <span className="tabular-nums text-muted-fg">
                {globalStatus.classAOperationsCount.toLocaleString()} / {globalStatus.classAMaxOps.toLocaleString()} ({globalStatus.classAPercent.toFixed(1)}%)
              </span>
            </div>
            <Progress value={globalStatus.classAPercent} label="Class A operations used" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-4">
          <div>
            <span className="text-muted-fg">Remaining storage:</span>
            <p className="font-semibold text-fg tabular-nums">{globalStatus.remainingLabel}</p>
          </div>
          <div>
            <span className="text-muted-fg">Active stored size:</span>
            <p className="font-semibold text-fg tabular-nums">{globalStatus.activeLabel}</p>
          </div>
          <div>
            <span className="text-muted-fg">Anti-Spam Rate Limit:</span>
            <p className="font-semibold text-fg">30 uploads / hr / user</p>
          </div>
          <div>
            <span className="flex items-center gap-1 text-muted-fg">
              <Timer size={12} /> Next reset:
            </span>
            <p className="font-semibold text-fg" title={globalStatus.resetDateFormatted}>
              in {globalStatus.daysRemaining} days (1st of month)
            </p>
          </div>
        </div>
      </Card>

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="Files stored" value={totals.count.toLocaleString()} />
        <Stat label="Active storage" value={formatBytes(totals.bytes)} />
        <Stat label="Shared with admin" value={totals.shared.toLocaleString()} />
      </section>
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
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-bg-subtle text-xs text-muted-fg">
                <tr>
                  <th className="px-3 py-3 font-medium">Owner</th>
                  <th className="px-3 py-3 font-medium">File</th>
                  <th className="px-3 py-3 font-medium">Kind</th>
                  <th className="px-3 py-3 font-medium">Size</th>
                  <th className="px-3 py-3 font-medium">Uploaded</th>
                  <th className="px-3 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => (
                  <tr
                    key={file.id}
                    className="border-t border-border"
                    data-testid={`row-admin-file-${file.id}`}
                  >
                    <td className="px-3 py-3">
                      <Link
                        href={`/admin/users/${file.userId}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {file.userName}
                      </Link>
                      <p className="text-xs text-muted-fg">
                        @{file.userUsername ?? `user${file.userId}`}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-medium">{file.name}</td>
                    <td className="px-3 py-3">
                      <Badge>{file.kind}</Badge>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {formatBytes(file.size)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-fg">
                      {dateLabel(file.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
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
  );
}
