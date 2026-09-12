import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { PlaygroundClient } from "@/components/playground-client";
import { currentUser } from "@/lib/session";
import { loadPlaygroundFile } from "@/app/actions/playground";
import { PageVisitTracker } from "@/components/page-visit-tracker";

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

  let initialFile: { id: number; name: string; code: string; version: number; readOnly: boolean } | undefined;
  if (user && rawFileId && Number.isSafeInteger(rawFileId)) {
    const result = await loadPlaygroundFile(rawFileId);
    if (result.ok) initialFile = { id: result.fileId, name: result.filename, code: result.code, version: result.version, readOnly: result.readOnly };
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
      <PageVisitTracker rewardKey="first_playground" />
    </div>
  );
}
