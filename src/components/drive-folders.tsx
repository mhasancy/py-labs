"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Folder, FolderPlus, HardDrive, Trash2 } from "lucide-react";
import Link from "@/components/link";
import { Button, Input } from "@/components/ui";
import { createOwnFolder, deleteOwnFolder } from "@/app/actions/files";
import { MAX_FOLDER_NAME, childFolders, folderAncestry, folderName } from "@/lib/drive-folders";

/** The Drive address of a folder. The top of the Drive is plain /files. */
export function folderHref(path: string): string {
  return path ? `/files?folder=${encodeURIComponent(path)}` : "/files";
}

/**
 * Where you are in the Drive and the folders inside it (migration 0051):
 * a path of links, the folders here as rows, New folder, and Delete folder for
 * an empty one. The files of the folder are listed by FileList under it.
 */
export function DriveFolders({ folders, current, empty }: { folders: string[]; current: string; empty: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const children = childFolders(folders, current);

  const create = () =>
    startTransition(async () => {
      const result = await createOwnFolder(current, name);
      setMessage(result.ok ? `Folder ${name.trim()} made.` : result.message ?? "That folder could not be made.");
      if (result.ok) {
        setCreating(false);
        setName("");
        router.refresh();
      }
    });

  const remove = () =>
    startTransition(async () => {
      const result = await deleteOwnFolder(current);
      if (result.ok) router.push(folderHref(folderAncestry(current).at(-2) ?? ""));
      else setMessage(result.message ?? "That folder could not be deleted.");
    });

  return (
    <div className="space-y-3" data-testid="drive-folders">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Folder path">
          <ol className="flex flex-wrap items-center gap-1 text-base">
            <li>
              {current ? (
                <Link href={folderHref("")} className="text-link inline-flex items-center gap-1.5" data-testid="link-folder-top">
                  <HardDrive aria-hidden="true" className="size-4" /> My Drive
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold" aria-current="page">
                  <HardDrive aria-hidden="true" className="size-4" /> My Drive
                </span>
              )}
            </li>
            {folderAncestry(current).map((path) => (
              <li key={path} className="inline-flex items-center gap-1">
                <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                {path === current ? (
                  <span className="font-semibold break-all" aria-current="page">{folderName(path)}</span>
                ) : (
                  <Link href={folderHref(path)} className="text-link break-all">{folderName(path)}</Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {current && empty ? (
            <Button type="button" size="sm" variant="ghost" className="text-danger-text" disabled={pending} onClick={remove} data-testid="button-delete-folder">
              <Trash2 aria-hidden="true" className="size-4" /> Delete folder
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => {
              setMessage(null);
              setCreating((open) => !open);
            }}
            aria-expanded={creating}
            data-testid="button-new-folder"
          >
            <FolderPlus aria-hidden="true" className="size-4" /> New folder
          </Button>
        </div>
      </div>

      {creating ? (
        <form
          className="flex max-w-md items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) create();
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Folder name</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_FOLDER_NAME}
              placeholder="Folder name, for example data"
              autoFocus
              data-testid="input-folder-name"
            />
          </label>
          <Button type="submit" size="md" disabled={pending || !name.trim()} data-testid="button-create-folder">
            Make folder
          </Button>
        </form>
      ) : null}

      {children.length ? (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Folders here" data-testid="list-folders">
          {children.map((path) => (
            <li key={path}>
              <Link
                href={folderHref(path)}
                className="row-link flex items-center gap-2 rounded-md border border-border p-3 hover:border-foreground hover:bg-muted"
                data-testid={`link-folder-${path}`}
              >
                <Folder aria-hidden="true" className="size-5 shrink-0 text-primary-text" />
                <span className="min-w-0 truncate font-medium text-foreground">{folderName(path)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {message ? (
        <p className="text-sm text-muted-foreground" role="status" data-testid="text-folder-status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
