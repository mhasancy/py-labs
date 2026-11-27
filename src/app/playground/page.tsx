import type { Metadata } from "next";
import { PageHero } from "@/components/run-it";
import { PlaygroundClient } from "@/components/playground-client";
import { currentUser } from "@/lib/session";
import { loadPlaygroundFile } from "@/app/actions/playground";

export const metadata: Metadata = {
  title: "Python playground",
  description:
    "Write and run Python in your browser: code on the left, output on the right, resizable panes, and fullscreen.",
};

/** The keys the playground answers to (`playground-client.tsx`); shown, never bound here. */
const KEYS: { keys: string[]; does: string }[] = [
  { keys: ["Ctrl", "Enter"], does: "Run" },
  { keys: ["Ctrl", "S"], does: "Save to Drive" },
  { keys: ["F"], does: "Fullscreen" },
  { keys: ["Esc"], does: "Leave fullscreen" },
];

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams?: Promise<{ fileId?: string }>;
}) {
  const user = await currentUser();
  const params = searchParams ? await searchParams : undefined;
  const rawFileId = params?.fileId ? Number(params.fileId) : undefined;

  let initialFile: { id: number; name: string; code: string; version: number; readOnly: boolean } | undefined;
  if (user && rawFileId && Number.isSafeInteger(rawFileId)) {
    const result = await loadPlaygroundFile(rawFileId);
    if (result.ok) initialFile = { id: result.fileId, name: result.filename, code: result.code, version: result.version, readOnly: result.readOnly };
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHero
        id="playground-title"
        size="compact"
        eyebrow="Playground"
        title="A blank file and a Run button"
        lede="Code on the left, output on the right. If your program calls input(), it asks you for the value in the output pane. Drag the divider to resize, or press F for fullscreen."
      >
        <ul className="flex flex-wrap gap-2 pt-1" aria-label="Keyboard shortcuts" data-testid="playground-keys">
          {KEYS.map((item) => (
            <li key={item.does} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs">
              <span className="flex items-center gap-1">
                {item.keys.map((key) => (
                  <kbd key={key} className="rounded-md border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-2xs text-foreground">
                    {key}
                  </kbd>
                ))}
              </span>
              <span className="text-muted-foreground">{item.does}</span>
            </li>
          ))}
        </ul>
      </PageHero>
      <PlaygroundClient
        user={user ? { id: user.id, name: user.name, email: user.email } : null}
        initialFile={initialFile}
      />
    </div>
  );
}
