import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Files, HardDrive, Users } from "lucide-react";
import {
  Card,
  PageHeader,
  Progress,
} from "@/components/ui";
import { FileList } from "@/components/file-list";
import { FileUploader } from "@/components/file-uploader";
import { SharedFileList } from "@/components/shared-file-list";
import { DriveRefresh } from "@/components/drive-refresh";
import { globalStorageStatus, listFiles, listFileSharesForOwner, listFilesSharedWithUser, storageUsed } from "@/db/queries/files";
import { currentUser, signInPath } from "@/lib/session";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  formatBytes,
} from "@/lib/storage";
import type { FileKind } from "@/lib/storage";

export const metadata: Metadata = {
  title: "PyLabs Drive",
  description:
    "Store private files and explicitly share them with an administrator or another learner ID.",
};

import { formatDateTime } from "@/lib/date";

// Matches the date formatting used elsewhere in the app. Stored stamps have been
// written in both units over the life of the table, so anything that looks like
// seconds is widened to milliseconds before formatting.
const formatDate = (stamp: number) =>
  formatDateTime(stamp < 1e12 ? stamp * 1000 : stamp);

export default async function FilesPage() {
  // A banned or expired account can arrive with a cookie and no user, so the
  // page redirects with a useful status rather than throwing.
  const user = await currentUser();
  if (!user) redirect(await signInPath("/files"));
  const [shares, ownedFiles, sharedFiles, used, globalStatus] = await Promise.all([
    listFileSharesForOwner(user.id),
    listFiles(user.id),
    listFilesSharedWithUser(user.id, user.role),
    storageUsed(user.id),
    globalStorageStatus(),
  ]);
  const files = ownedFiles.map((file) => ({
    id: file.id,
    name: file.name,
    kind: file.kind as FileKind,
    quarantined: !!file.quarantined,
    size: file.size,
    sizeLabel: formatBytes(file.size),
    createdAt: file.createdAt,
    dateLabel: formatDate(file.createdAt),
    shares: shares
      .filter((share) => share.fileId === file.id)
      .map((share) => ({
        shareKey: share.shareKey,
        recipientUsername: share.recipientUsername,
      })),
  }));
  const sharedWithMe = sharedFiles.map((file) => ({
    ...file,
    sizeLabel: formatBytes(file.size),
  }));
  const remaining = Math.max(0, MAX_TOTAL_BYTES - used);
  const usedPercent = (used / MAX_TOTAL_BYTES) * 100;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <DriveRefresh />
      <PageHeader
        eyebrow="Cloud Storage"
        title="PyLabs Drive"
        lead="Your uploads are private by default. Download them again anytime, or explicitly share one with administrators or another learner ID."
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] gap-6 items-stretch">
        <div className="h-full">
          <Card className="h-full flex flex-col justify-between space-y-4 hover-lift p-6 border-border" data-testid="storage-meter">
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-subtle text-primary-text shrink-0">
                    <HardDrive size={18} />
                  </div>
                  <h2 className="text-lg font-bold text-foreground">Storage Quota</h2>
                </div>
                <p className="text-sm font-semibold tabular-nums text-muted-foreground">
                  {formatBytes(used)} of {formatBytes(MAX_TOTAL_BYTES)} used
                </p>
              </div>
              <Progress value={usedPercent} label="Storage used" className="progress-shimmer" />
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div className="sm:justify-self-start text-left">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Files
                </dt>
                <dd className="mt-1 font-medium tabular-nums">{files.length}</dd>
              </div>
              <div className="sm:justify-self-center text-left">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Space left
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {formatBytes(remaining)}
                </dd>
              </div>
              <div className="sm:justify-self-end text-right">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  Per file
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {formatBytes(MAX_FILE_BYTES)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-auto pt-3 border-t border-border-subtle text-2xs break-words leading-relaxed text-muted-foreground">
            Accepted file types: {ALLOWED_EXTENSIONS.join(" ")}
          </div>
          </Card>
        </div>

        <div className="h-full">
          <FileUploader
            maxFileBytes={MAX_FILE_BYTES}
            maxFileLabel={formatBytes(MAX_FILE_BYTES)}
            extensions={ALLOWED_EXTENSIONS}
            isGlobalLimitReached={globalStatus.isExceeded}
            globalResetDate={globalStatus.resetDateFormatted}
          />
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Files size={18} className="text-primary-text" /> Your files
        </h2>
        <FileList
          files={files}
          emptyBody={`Keep Python and web projects, notebooks, datasets, Office/OpenDocument files, images and archives here. Up to ${formatBytes(MAX_FILE_BYTES)} per file and ${formatBytes(MAX_TOTAL_BYTES)} in total, for these types: ${ALLOWED_EXTENSIONS.join(" ")}`}
        />
      </section>

      <section className="space-y-4" data-testid="shared-with-me">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Users size={18} className="text-primary-text" /> Shared with you
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Files other learners have deliberately made available to your ID.
          </p>
        </div>
        <SharedFileList files={sharedWithMe} />
      </section>
    </div>
  );
}
