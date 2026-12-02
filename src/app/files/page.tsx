import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Progress } from "@/components/ui";
import { PageHero, SectionHead } from "@/components/run-it";
import { FileList } from "@/components/file-list";
import { FileUploader } from "@/components/file-uploader";
import { SharedFileList } from "@/components/shared-file-list";
import { DriveRefresh } from "@/components/drive-refresh";
import { listFiles, listFileSharesForOwner, listFilesSharedWithUser, storageUsed, uploadAdmissionStatus } from "@/db/queries/files";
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
    // One indexed read; the full admin storage status would scan every learner's files.
    uploadAdmissionStatus(),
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
    <div className="page-stack">
      <DriveRefresh />
      <PageHero
        id="files-title"
        className="head-wide"
        title="PyLabs Drive"
        lede="Your uploads are private by default. Download them again anytime, or explicitly share one with administrators or another learner ID."
        panel={
          <div data-testid="storage-meter">
            <p className="text-item tabular-nums">
              {formatBytes(used)} of {formatBytes(MAX_TOTAL_BYTES)} used
            </p>
            <Progress value={usedPercent} label="Storage used" className="mt-2" />
            {/* The three limits apart, as on the live Drive (owner, 2026-12-01). */}
            <dl className="mt-3 grid grid-cols-3 gap-x-4 text-base tabular-nums">
              <div>
                <dt className="text-sm text-muted-foreground">Files</dt>
                <dd className="font-semibold">{files.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Space left</dt>
                <dd className="font-semibold">{formatBytes(remaining)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Per file</dt>
                <dd className="font-semibold">{formatBytes(MAX_FILE_BYTES)}</dd>
              </div>
            </dl>
          </div>
        }
      />

      {/* One column, as on the live Drive: add a file, then your files, then what is shared with you. */}
      <section aria-labelledby="files-upload" className="space-y-4">
        <h2 id="files-upload" className="text-title">
          Add a file
        </h2>
        <FileUploader
          maxFileBytes={MAX_FILE_BYTES}
          maxFileLabel={formatBytes(MAX_FILE_BYTES)}
          extensions={ALLOWED_EXTENSIONS}
          isGlobalLimitReached={globalStatus.isExceeded}
          globalResetDate={globalStatus.resetDateFormatted}
        />
        {/* Always shown, as on the live Drive (owner, 2026-12-01). */}
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold">Accepted file types:</span>{" "}
          <span className="font-mono text-xs break-words">{ALLOWED_EXTENSIONS.join(" ")}</span>
        </p>
      </section>

      <section aria-labelledby="files-yours" className="space-y-4">
        <SectionHead id="files-yours" title="Your files" />
        <FileList
          files={files}
          emptyBody={`Keep Python and web projects, notebooks, datasets, Office/OpenDocument files, images and archives here. Up to ${formatBytes(MAX_FILE_BYTES)} per file and ${formatBytes(MAX_TOTAL_BYTES)} in total.`}
        />
      </section>

      <section aria-labelledby="files-shared" className="space-y-4" data-testid="shared-with-me">
        <SectionHead
          id="files-shared"
          title="Shared with you"
          lede="Files other learners have deliberately made available to your ID."
        />
        <SharedFileList files={sharedWithMe} />
      </section>
    </div>
  );
}
