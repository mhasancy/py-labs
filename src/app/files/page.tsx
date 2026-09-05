import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Download, HardDrive, Users } from "lucide-react";
import {
  buttonClass,
  Card,
  EmptyState,
  PageHeader,
  Progress,
} from "@/components/ui";
import { FileList } from "@/components/file-list";
import { FileUploader } from "@/components/file-uploader";
import { UserHandle } from "@/components/user-handle";
import {
  globalStorageStatus,
  listFiles,
  listFileSharesForOwner,
  listFilesSharedWithUser,
  storageUsed,
} from "@/lib/queries";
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
  const shares = await listFileSharesForOwner(user.id);
  const files = (await listFiles(user.id)).map((file) => ({
    id: file.id,
    name: file.name,
    kind: file.kind as FileKind,
    sizeLabel: formatBytes(file.size),
    dateLabel: formatDate(file.createdAt),
    shares: shares
      .filter((share) => share.fileId === file.id)
      .map((share) => ({
        shareKey: share.shareKey,
        recipientUsername: share.recipientUsername,
      })),
  }));
  const sharedWithMe = await listFilesSharedWithUser(user.id, user.role);
  const used = await storageUsed(user.id);
  const remaining = Math.max(0, MAX_TOTAL_BYTES - used);
  const usedPercent = (used / MAX_TOTAL_BYTES) * 100;
  const globalStatus = await globalStorageStatus();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Cloud Storage"
        title="PyLabs Drive"
        lead="Your uploads are private by default. Download them again anytime, or explicitly share one with administrators or another learner ID."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card className="space-y-4 hover-lift p-6 border-border/80" data-testid="storage-meter">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <HardDrive size={18} />
              </div>
              <h2 className="text-lg font-bold text-fg">Storage Quota</h2>
            </div>
            <p className="text-sm font-semibold tabular-nums text-muted-fg">
              {formatBytes(used)} of {formatBytes(MAX_TOTAL_BYTES)} used
            </p>
          </div>
          <Progress value={usedPercent} label="Storage used" className="progress-shimmer" />
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                Files
              </dt>
              <dd className="mt-1 font-medium tabular-nums">{files.length}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                Space left
              </dt>
              <dd className="mt-1 font-medium tabular-nums">
                {formatBytes(remaining)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                Per file
              </dt>
              <dd className="mt-1 font-medium tabular-nums">
                {formatBytes(MAX_FILE_BYTES)}
              </dd>
            </div>
          </dl>
        </Card>

        <FileUploader
          maxFileBytes={MAX_FILE_BYTES}
          maxFileLabel={formatBytes(MAX_FILE_BYTES)}
          extensions={ALLOWED_EXTENSIONS}
          isGlobalLimitReached={globalStatus.isExceeded}
          globalResetDate={globalStatus.resetDateFormatted}
        />
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Your files</h2>
        <FileList
          files={files}
          emptyBody={`Keep Python and web projects, notebooks, datasets, Office/OpenDocument files, images and archives here. Up to ${formatBytes(MAX_FILE_BYTES)} per file and ${formatBytes(MAX_TOTAL_BYTES)} in total, for these types: ${ALLOWED_EXTENSIONS.join(" ")}`}
        />
      </section>

      <section className="space-y-4" data-testid="shared-with-me">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Users size={18} className="text-primary" /> Shared with you
          </h2>
          <p className="mt-1 text-sm text-muted-fg">
            Files other learners have deliberately made available to your ID.
          </p>
        </div>
        {sharedWithMe.length ? (
          <Card className="overflow-hidden p-0">
            <ul className="divide-y divide-border" role="list">
              {sharedWithMe.map((file) => (
                <li
                  key={file.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
                  data-testid={`shared-file-${file.id}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-all">{file.name}</p>
                    <p className="mt-0.5 text-xs text-muted-fg inline-flex items-center gap-1 flex-wrap">
                      <span>From</span>
                      <UserHandle username={file.ownerUsername} email={file.ownerName} size="xs" />
                      <span>· {formatBytes(file.size)} · Added {formatDate(file.createdAt)}</span>
                    </p>
                  </div>
                  <a
                    href={`/api/files/${file.id}`}
                    className={buttonClass({ variant: "outline", size: "sm" })}
                    data-testid={`link-shared-download-${file.id}`}
                  >
                    <Download size={14} /> Download
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState
            title="Nothing shared with you"
            body="When another learner shares a file with your ID, it will appear here."
          />
        )}
      </section>

      <p className="text-xs leading-relaxed text-muted-fg">
        Up to {formatBytes(MAX_FILE_BYTES)} per file and{" "}
        {formatBytes(MAX_TOTAL_BYTES)} in total. Accepted file types:{" "}
        <span className="break-words">{ALLOWED_EXTENSIONS.join(" ")}</span>
      </p>
    </div>
  );
}
