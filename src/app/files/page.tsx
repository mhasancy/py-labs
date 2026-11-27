import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Files, HardDrive, Upload, Users } from "lucide-react";
import { Progress } from "@/components/ui";
import { PageHero, SectionHead, Window } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-10">
      <DriveRefresh />
      <PageHero
        id="files-title"
        eyebrow="Cloud Storage"
        title="PyLabs Drive"
        lede="Your uploads are private by default. Download them again anytime, or explicitly share one with administrators or another learner ID."
        panel={
          <Window
            label="storage quota"
            tone="primary"
            status={<HardDrive size={14} className="text-primary-text" aria-hidden="true" />}
            testId="storage-meter"
          >
            <p className="font-mono text-sm font-medium tabular-nums text-foreground">
              {formatBytes(used)} of {formatBytes(MAX_TOTAL_BYTES)} used
            </p>
            <Progress value={usedPercent} label="Storage used" className="progress-shimmer mt-3" />
            <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border-subtle pt-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Files</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums">{files.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Space left</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums">{formatBytes(remaining)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Per file</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums">{formatBytes(MAX_FILE_BYTES)}</dd>
              </div>
            </dl>
          </Window>
        }
      />

      <section aria-labelledby="files-upload" className="space-y-5">
        <SectionHead
          id="files-upload"
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <Upload size={13} aria-hidden="true" /> Upload
            </span>
          }
          title="Add a file"
          size="md"
        />
        <FileUploader
          maxFileBytes={MAX_FILE_BYTES}
          maxFileLabel={formatBytes(MAX_FILE_BYTES)}
          extensions={ALLOWED_EXTENSIONS}
          isGlobalLimitReached={globalStatus.isExceeded}
          globalResetDate={globalStatus.resetDateFormatted}
        />
        <p className="break-words text-2xs leading-relaxed text-muted-foreground">
          Accepted file types: <span className="font-mono">{ALLOWED_EXTENSIONS.join(" ")}</span>
        </p>
      </section>

      <section aria-labelledby="files-yours" className="space-y-5">
        <SectionHead
          id="files-yours"
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <Files size={13} aria-hidden="true" /> Private
            </span>
          }
          title="Your files"
          size="md"
        />
        <FileList
          files={files}
          emptyBody={`Keep Python and web projects, notebooks, datasets, Office/OpenDocument files, images and archives here. Up to ${formatBytes(MAX_FILE_BYTES)} per file and ${formatBytes(MAX_TOTAL_BYTES)} in total, for these types: ${ALLOWED_EXTENSIONS.join(" ")}`}
        />
      </section>

      <section aria-labelledby="files-shared" className="space-y-5" data-testid="shared-with-me">
        <SectionHead
          id="files-shared"
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <Users size={13} aria-hidden="true" /> Shared
            </span>
          }
          title="Shared with you"
          lede="Files other learners have deliberately made available to your ID."
          size="md"
        />
        <SharedFileList files={sharedWithMe} />
      </section>
    </div>
  );
}
