"use client";

import Link from "@/components/link";
import {
  Archive,
  Braces,
  Download,
  FileCode2,
  FileText,
  Image as ImageIcon,
  Play,
  Table2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { NavTooltip } from "@/components/nav-tooltip";
import { ClientDate } from "@/components/client-date";
import { UserHandle } from "@/components/user-handle";
import { FileReportControl } from "@/components/file-report-control";
import type { FileKind } from "@/lib/storage";

const KIND_ICONS = {
  code: FileCode2,
  text: FileText,
  data: Table2,
  doc: FileText,
  image: ImageIcon,
  archive: Archive,
  other: Braces,
} satisfies Record<FileKind, LucideIcon>;

export type SharedFileItem = {
  id: number;
  name: string;
  size: number;
  sizeLabel: string;
  kind: string;
  createdAt: number;
  ownerId: number;
  ownerUsername: string | null;
  ownerName: string;
};

type SharedFileListProps = {
  files: SharedFileItem[];
};

export function SharedFileList({ files }: SharedFileListProps) {
  if (!files.length) {
    return (
      <EmptyState
        title="Nothing shared with you"
        body="When another learner shares a file with your ID, it will appear here."
      />
    );
  }

  return (
    <div className="relative scroll-cue">
      <table className="w-full border-collapse border-b border-border-subtle text-left text-base">
        <thead>
          <tr className="text-sm font-medium text-muted-foreground max-sm:sr-only">
            <th scope="col" className="sr-only">Number</th>
            <th scope="col" className="py-3 pr-panel">Filename</th>
            <th scope="col" className="py-3 pr-panel text-right whitespace-nowrap max-lg:hidden">Size</th>
            <th scope="col" className="py-3 pr-panel whitespace-nowrap max-sm:hidden">Added</th>
            <th scope="col" className="py-3 pr-panel whitespace-nowrap max-sm:hidden">Shared by</th>
            <th scope="col" className="py-2 text-right whitespace-nowrap">Actions</th>
          </tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-border-subtle">
          {files.map((file, index) => {
            const fileKind = (file.kind as FileKind) in KIND_ICONS ? (file.kind as FileKind) : "other";
            const Icon = KIND_ICONS[fileKind];
            const isPythonOrCode = file.name.toLowerCase().endsWith(".py");
            const normalizedStamp = file.createdAt < 1e12 ? file.createdAt * 1000 : file.createdAt;

            return (
              <tr
                key={file.id}
                className="transition-colors hover:bg-muted max-sm:flex max-sm:flex-wrap max-sm:items-center"
                data-testid={`shared-file-${file.id}`}
              >
                <td className="sr-only">{index + 1}</td>
                <td className="py-3 pr-panel max-sm:w-full max-sm:pb-0">
                  <div className="flex items-center gap-2 sm:min-w-45">
                    <Icon className="size-4 shrink-0 text-primary-text" aria-hidden />
                    <span className="font-medium text-foreground break-all">{file.name}</span>
                  </div>
                </td>
                <td className="py-3 pr-panel text-right text-sm text-muted-foreground tabular-nums whitespace-nowrap max-lg:hidden">
                  {file.sizeLabel}
                </td>
                <td className="py-3 pr-panel whitespace-nowrap max-sm:hidden">
                  <ClientDate stamp={normalizedStamp} twoLine />
                </td>
                <td className="py-3 pr-panel whitespace-nowrap max-sm:hidden">
                  <UserHandle
                    username={file.ownerUsername}
                    email={file.ownerName}
                    size="xs"
                  />
                </td>
                <td className="py-2 text-right whitespace-nowrap max-sm:-ml-3 max-sm:py-0.5 max-sm:text-left">
                  <div className="inline-flex items-center justify-end gap-1">
                    <FileReportControl fileId={file.id} />
                    <NavTooltip label="Download file" side="top">
                      <a
                        href={`/api/files/${file.id}`}
                        aria-label="Download file"
                        className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                        data-testid={`link-shared-download-${file.id}`}
                      >
                        <Download className="size-5" />
                      </a>
                    </NavTooltip>
                    {isPythonOrCode ? (
                      <NavTooltip label="Open in the playground" side="top">
                        <Link
                          href={`/playground?fileId=${file.id}`}
                          aria-label="Open in the playground"
                          className="inline-flex size-10 items-center pointer-coarse:size-11 justify-center rounded-md text-primary-text transition-colors hover:bg-primary-subtle"
                        >
                          <Play className="size-5" />
                        </Link>
                      </NavTooltip>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
