import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { PlaygroundClient } from "@/components/playground-client";

export const metadata: Metadata = {
  title: "Python playground",
  description:
    "Write and run Python in your browser: code on the left, output on the right, resizable panes, and fullscreen.",
};

export default function PlaygroundPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader
        eyebrow="Playground"
        title="A blank file and a Run button"
        lead="Code on the left, output on the right. If your program calls input(), it asks you for the value in the output pane. Drag the divider to resize, or go fullscreen to focus."
      />
      <PlaygroundClient />
    </div>
  );
}
