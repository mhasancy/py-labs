import { GuideLink } from "@/components/guide-link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, SectionHead } from "@/components/run-it";
import { FileList } from "@/components/file-list";
import { FileUploader } from "@/components/file-uploader";
import { SharedFileList } from "@/components/shared-file-list";
import { DriveRefresh } from "@/components/drive-refresh";
import { DriveFolders } from "@/components/drive-folders";
import { childFolders, folderName, normalizeFolder } from "@/lib/drive-folders";
import { listFiles, listFolders, listActivePublicLinksForOwner, listFileSharesForOwner, listFilesSharedWithUser, storageUsed, uploadAdmissionStatus } from "@/db/queries/files";
import { listOwnClassFileShares, listShareTargets } from "@/db/queries/classes";
import { currentUser, signInPath } from "@/lib/session";
import {
  ALLOWED_EXTENSIONS,
  MAX_TOTAL_BYTES,
  formatBytes,
} from "@/lib/storage";
import type { FileKind } from "@/lib/storage";
import { BATCH_LIMIT_LABEL, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";
import { guideLimits } from "@/lib/guide/limits";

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

export default async function FilesPage({ searchParams }: { searchParams?: Promise<{ folder?: string | string[] }> } = {}) {
  // A banned or expired account can arrive with a cookie and no user, so the
  // page redirects with a useful status rather than throwing.
  const user = await currentUser();
  if (!user) {
    const signIn = await signInPath("/files");
    // A stale cookie still goes to sign-in with its reason; a guest sees what the Drive is.
    if (new URL(signIn, "http://pylabs.invalid").searchParams.has("reason")) redirect(signIn);
    return <GuestFiles signIn={signIn} storageMb={guideLimits().storageMb} />;
  }
  const params = searchParams ? await searchParams : undefined;
  // An unusable folder in the address opens the top of the Drive.
  const current = normalizeFolder(typeof params?.folder === "string" ? params.folder : "") ?? "";
  const [shares, ownedFiles, sharedFiles, used, globalStatus, publicLinks, classShares, classes, folders] = await Promise.all([
    listFileSharesForOwner(user.id),
    listFiles(user.id, { folder: current }),
    listFilesSharedWithUser(user.id, user.role),
    storageUsed(user.id),
    // One indexed read; the full admin storage status would scan every learner's files.
    uploadAdmissionStatus(),
    listActivePublicLinksForOwner(user.id),
    listOwnClassFileShares(user.id),
    listShareTargets(user.id),
    listFolders(user.id),
  ]);
  const publicLinkByFile = new Map(publicLinks.map((link) => [link.fileId, link]));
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
      }))
      .concat(
        classShares
          .filter((share) => share.itemId === file.id)
          .map((share) => ({ shareKey: `class:${share.classId}`, recipientUsername: null, className: share.className })),
      ),
    publicLinkId: publicLinkByFile.get(file.id)?.id ?? null,
    publicLinkGallery: publicLinkByFile.get(file.id)?.gallery ?? null,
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
        lede="Your uploads are private by default. Download them again anytime, or share one with administrators, another learner ID or a class you are in."
        panel={
          <div data-testid="storage-meter">
            <p className="text-item tabular-nums">
              {formatBytes(used)} of {formatBytes(MAX_TOTAL_BYTES)} used
            </p>
            <Progress value={usedPercent} label="Storage used" className="mt-2" />
            {/* The three limits apart, as on the live Drive (owner, 2026-12-01). */}
            <dl className="mt-3 grid grid-cols-3 gap-x-4 text-base tabular-nums">
              <div>
                <dt className="text-sm text-muted-foreground">{current ? "Files here" : "Files"}</dt>
                <dd className="font-semibold">{files.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Space left</dt>
                <dd className="font-semibold">{formatBytes(remaining)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Per upload</dt>
                <dd className="font-semibold">{BATCH_LIMIT_LABEL}</dd>
              </div>
            </dl>
          </div>
        }
      >
        <GuideLink id="drive" label="How your Drive works" />
      </PageHero>

      {/* One column, as on the live Drive: add a file, then your files, then what is shared with you. */}
      <section aria-labelledby="files-upload" className="space-y-4">
        <h2 id="files-upload" className="text-title">
          {current ? `Add files to ${folderName(current)}` : "Add files"}
        </h2>
        <FileUploader
          extensions={ALLOWED_EXTENSIONS}
          folder={current}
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
        <DriveFolders folders={folders} current={current} empty={!files.length && !childFolders(folders, current).length} />
        <FileList
          files={files}
          folders={folders}
          current={current}
          classes={classes.map(({ id, name }) => ({ id, name }))}
          emptyBody={current ? "This folder has no files yet. Upload files above while you are in it, or move a file here." : `Keep Python and web projects, notebooks, datasets, Office/OpenDocument files, images and archives here. Up to ${MAX_FILES_PER_BATCH} files and ${BATCH_LIMIT_LABEL} at a time, ${formatBytes(MAX_TOTAL_BYTES)} in total.`}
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

/** A guest sees what the Drive is and how to start, not a silent redirect (plan V4). */
function GuestFiles({ signIn, storageMb }: { signIn: string; storageMb: number }) {
  return (
    <div className="page-stack">
      <PageHero
        id="files-title"
        title="Your Drive"
        lede={`A private place for your Python programs and project files. Every ID gets ${storageMb} MB. Save from the playground, download again anytime, or share a file with a class you are in. A free ID needs no email address.`}
      >
        <GuideLink id="drive" label="How your Drive works" />
      </PageHero>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href={signIn} size="lg">
          Sign in
        </ButtonLink>
        <ButtonLink href="/signup" size="lg" variant="outline">
          Create a free ID
        </ButtonLink>
      </div>
    </div>
  );
}
