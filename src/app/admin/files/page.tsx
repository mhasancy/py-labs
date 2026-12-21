import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import { AdminFileActions } from "@/components/admin/admin-file-actions";
import { Crumbs } from "@/components/crumbs";
import { Badge, EmptyState, Progress, Callout } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { adminDenied } from "@/components/admin/admin-denied";
import { adminFiles } from "@/db/queries/admin";
import {
  adminStorageTotals,
  globalStorageStatus,
  listGalleryQueue,
  storageBackendLabel,
} from "@/db/queries/files";
import { AdminGalleryActions } from "@/components/admin/admin-gallery-actions";
import { publicLinkPath } from "@/lib/public-links";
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
    return adminDenied();
  }
  const [files, totals, globalStatus, gallery] = await Promise.all([
    adminFiles(200),
    adminStorageTotals(),
    globalStorageStatus(),
    listGalleryQueue(),
  ]);

  return (
    <div className="page-stack">
      <PageHero
        crumbs={
          <Crumbs
            items={[
              { label: "Admin console", href: "/admin", testId: "link-admin" },
              { label: "Stored files" },
            ]}
          />
        }
        id="admin-files-title"
        title="Stored files and storage quota"
        lede="Storage in use, the Cloudflare R2 safety limits, and files shared with administrators."
      />

      <StatStrip
        label="Stored files"
        stats={[
          { label: "Files stored", value: totals.count.toLocaleString() },
          { label: "Active storage", value: formatBytes(totals.bytes) },
          { label: "Shared with admin", value: totals.shared.toLocaleString() },
        ]}
      />

      <section data-testid="card-storage-quota" aria-labelledby="admin-quota-title" className="space-y-block">
        <div className="flex flex-wrap items-baseline justify-between gap-x-block gap-y-1">
          <h2 id="admin-quota-title" className="text-title">
            Cloudflare storage shield
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 text-base text-muted-foreground">
            <span>
              {storageBackendLabel(globalStatus.backend)}
              {process.env.R2_BUCKET_NAME ? ` (${process.env.R2_BUCKET_NAME})` : ""}
            </span>
            {globalStatus.isExceeded ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-danger-text">
                <AlertTriangle aria-hidden="true" className="size-4" />
                {globalStatus.isEmergencyPaused ? "Locked" : "Paused"}
              </span>
            ) : globalStatus.percentUsed > 85 ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-warning-text">
                <AlertTriangle aria-hidden="true" className="size-4" />
                Warning
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-success-text">
                <CheckCircle2 aria-hidden="true" className="size-4" />
                Healthy
              </span>
            )}
          </p>
        </div>

        <div className="grid gap-x-column gap-y-block sm:grid-cols-2">
          <QuotaMetric
            label="Data volume, lifetime limit"
            value={`${globalStatus.activeLabel} / ${globalStatus.maxLabel}`}
            percent={globalStatus.activePercent}
          />
          <QuotaMetric
            label="Class A mutation operations"
            value={`${globalStatus.classAOperationsCount.toLocaleString()} / ${globalStatus.classAMaxOps.toLocaleString()}`}
            percent={globalStatus.classAPercent}
          />
        </div>

        {globalStatus.pauseReason ? (
          <Callout tone="danger" title="Upload protection active">
            {globalStatus.pauseReason}
          </Callout>
        ) : null}
      </section>

      <section aria-labelledby="admin-gallery-title" data-testid="admin-gallery-queue">
        <h2 id="admin-gallery-title" className="text-title">
          Gallery requests
        </h2>
        <p className="text-base text-muted-foreground">
          Learners ask for a public link to appear in the Made by learners gallery on the Playground. Open the code, read it,
          then approve or reject. The gallery shows the title, never a name. An edit after approval takes it out until you
          approve it again.
        </p>
        {gallery.length ? (
          <div className="mt-3 scroll-cue">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="row-head">Title</th>
                  <th scope="col">File</th>
                  <th scope="col">State</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {gallery.map((item) => (
                  <tr key={item.id} data-testid={`row-gallery-${item.id}`}>
                    <td className="row-head">{item.title}</td>
                    <td>
                      <span className="block font-medium">{item.fileName}</span>
                      <span className="block text-sm text-muted-foreground">
                        {formatBytes(item.fileSize)},{" "}
                        <Link href={`/admin/users/${item.userId}`} className="text-link">owner</Link>
                      </span>
                    </td>
                    <td>
                      <Badge>{item.state === "requested" ? "Waiting" : item.current ? "Shown" : "Edited since approval"}</Badge>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-3 whitespace-nowrap">
                        <a
                          href={publicLinkPath(item.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-link"
                          data-testid={`link-gallery-open-${item.id}`}
                        >
                          Open code
                          <ExternalLink aria-hidden="true" className="link-out size-3.5 shrink-0" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                        <AdminGalleryActions linkId={item.id} fileVersion={item.fileVersion} canApprove={item.state === "requested"} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-base text-muted-foreground">No requests waiting and nothing in the gallery yet.</p>
        )}
      </section>

      {files.length ? (
        <section aria-labelledby="admin-shared-title">
          <h2 id="admin-shared-title" className="text-title">
            Shared with admin
          </h2>
          <p className="text-base text-muted-foreground">
            Up to 200 recent files whose owners granted administrator access.
          </p>
          <div className="mt-3 scroll-cue">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="row-head">Owner</th>
                  <th scope="col">File</th>
                  <th scope="col">Kind</th>
                  <th scope="col" className="text-right">Size</th>
                  <th scope="col">Uploaded</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => (
                  <tr key={file.id} data-testid={`row-admin-file-${file.id}`}>
                    <td className="row-head whitespace-nowrap">
                      <Link
                        href={`/admin/users/${file.userId}`}
                        className="font-medium text-link"
                      >
                        {file.userName}
                      </Link>
                      <div>
                        <UserHandle username={file.userUsername} email={`user${file.userId}`} size="xs" />
                      </div>
                    </td>
                    <td className="font-medium">
                      <span className="block max-w-[20rem] truncate" title={file.name}>
                        {file.name}
                      </span>
                    </td>
                    <td>
                      <Badge>{file.kind}</Badge>
                    </td>
                    <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{formatBytes(file.size)}</td>
                    <td className="whitespace-nowrap text-muted-foreground tabular-nums">
                      <span className="block">{formatTimeOnly(file.createdAt)}</span>
                      <span className="block">{dateLabel(file.createdAt)}</span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-3 whitespace-nowrap">
                        <a
                          href={`/api/files/${file.id}`}
                          className="inline-flex min-h-9 items-center text-sm font-semibold text-link"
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
        </section>
      ) : (
        <EmptyState
          title="No files shared with admin"
          body="Private filenames stay hidden. A file will appear here only after its owner chooses Share with admin."
        />
      )}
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
    <div>
      <p className="flex items-baseline justify-between gap-3 text-base">
        <span>{label}</span>
        <span className="font-semibold tabular-nums">{percent.toFixed(1)}%</span>
      </p>
      <Progress className="mt-2" value={percent} label={`${label} used`} />
      <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">{value}</p>
    </div>
  );
}
