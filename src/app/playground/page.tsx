import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { PlaygroundClient } from "@/components/playground-client";
import { currentUser } from "@/lib/session";
import { canDownloadFile, getFile } from "@/lib/queries";
import { readObject } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Python playground",
  description:
    "Write and run Python in your browser: code on the left, output on the right, resizable panes, and fullscreen.",
};

export default async function PlaygroundPage({
  searchParams,
}: {
  searchParams?: Promise<{ fileId?: string }>;
}) {
  const user = await currentUser();
  const params = searchParams ? await searchParams : undefined;
  const rawFileId = params?.fileId ? Number(params.fileId) : undefined;

  let initialFile: { id: number; name: string; code: string } | undefined;

  if (user && rawFileId && Number.isInteger(rawFileId)) {
    const file = await getFile(rawFileId);
    const permitted =
      file &&
      (file.userId === user.id ||
        (await canDownloadFile(file, { id: user.id, role: user.role })));
    if (file && permitted) {
      try {
        const obj = await readObject(file.storageKey);
        if (obj) {
          const reader = obj.body.getReader();
          const chunks: Uint8Array[] = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) chunks.push(value);
          }
          const code = Buffer.concat(chunks).toString("utf8");
          initialFile = {
            id: file.id,
            name: file.name,
            code,
          };
        }
      } catch {
        // Fallback gracefully to default template if file cannot be read
      }
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        eyebrow="Playground"
        title="A blank file and a Run button"
        lead="Code on the left, output on the right. If your program calls input(), it asks you for the value in the output pane. Drag the divider to resize, or press F for fullscreen."
      />
      <PlaygroundClient
        user={user ? { id: user.id, name: user.name, email: user.email } : null}
        initialFile={initialFile}
      />
    </div>
  );
}
