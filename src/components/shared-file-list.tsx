"use client";

import Link from "next/link";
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
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-muted text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            <th scope="col" className="py-3.5 px-4 w-12 text-center">SL</th>
            <th scope="col" className="py-3.5 px-4">Filename</th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Size</th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Added</th>
            <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Shared by</th>
            <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {files.map((file, index) => {
            const fileKind = (file.kind as FileKind) in KIND_ICONS ? (file.kind as FileKind) : "other";
            const Icon = KIND_ICONS[fileKind];
            const isPythonOrCode = file.name.toLowerCase().endsWith(".py");
            const normalizedStamp = file.createdAt < 1e12 ? file.createdAt * 1000 : file.createdAt;

            return (
              <tr
                key={file.id}
                className="transition-colors hover:bg-muted even:bg-muted"
                data-testid={`shared-file-${file.id}`}
              >
                <td className="py-3.5 px-4 text-xs font-mono text-muted-foreground text-center tabular-nums">
                  {index + 1}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2.5 min-w-[180px]">
                    <Icon size={17} className="shrink-0 text-primary-text" aria-hidden />
                    <span className="font-medium text-foreground break-all">{file.name}</span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs text-muted-foreground font-mono tabular-nums whitespace-nowrap">
                  {file.sizeLabel}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <ClientDate stamp={normalizedStamp} twoLine />
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <UserHandle
                    username={file.ownerUsername}
                    email={file.ownerName}
                    size="xs"
                  />
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1">
                    <FileReportControl fileId={file.id} />
                    <NavTooltip label="Download file" side="top">
                      <a
                        href={`/api/files/${file.id}`}
                        aria-label="Download file"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        data-testid={`link-shared-download-${file.id}`}
                      >
                        <Download size={18} />
                      </a>
                    </NavTooltip>
                    {isPythonOrCode ? (
                      <NavTooltip label="Open in Python Playground" side="top">
                        <Link
                          href={`/playground?fileId=${file.id}`}
                          aria-label="Open in Python Playground"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-primary-text transition-colors hover:bg-primary-subtle"
                        >
                          <Play size={18} />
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
