// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PlaygroundFiles } from "../src/components/playground-files";
import { EMPTY_WORKSPACE, addFiles } from "../src/lib/playground-workspace";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const bytes = (text: string) => new TextEncoder().encode(text);
const workspace = addFiles(EMPTY_WORKSPACE, [
  { path: "main.py", data: bytes("print(1)"), source: "drive", driveId: 1, driveVersion: 1, unsaved: false },
  { path: "data/passwords.txt", data: bytes("x"), source: "drive", driveId: 2, driveVersion: 1, unsaved: false },
  { path: "data/tools/helper.py", data: bytes("y"), source: "drive", driveId: 3, driveVersion: 1, unsaved: false },
]).workspace;

let host: HTMLDivElement | null = null;
afterEach(() => { host?.remove(); host = null; });

function render(onOpen = vi.fn(), onNewFolder = vi.fn()) {
  host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <PlaygroundFiles workspace={workspace} signedIn driveFolderLabel="My Drive" drive={{ status: "ready", skipped: 0 }}
        onAdd={vi.fn()} onNewFolder={onNewFolder} onRemove={vi.fn()} onSave={vi.fn()} onReloadDrive={vi.fn()} onClose={vi.fn()}
        savingPath={null} message={null} onOpen={onOpen} isOpen={() => false} />,
    );
  });
  const q = (id: string) => host!.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = (id: string) => act(() => { q(id)!.click(); });
  return { q, click };
}

describe("Playground Files panel browsing", () => {
  it("shows one folder at a time with a path and an Up button", () => {
    const { q, click } = render();
    expect(q("button-files-up")?.hasAttribute("disabled")).toBe(true);
    expect(q("button-workspace-folder-data")).not.toBeNull();
    expect(q("workspace-file-data/passwords.txt")).toBeNull();

    click("button-workspace-folder-data");
    expect(q("files-path")?.textContent).toContain("data");
    expect(q("workspace-file-data/passwords.txt")).not.toBeNull();
    expect(q("workspace-file-main.py")).toBeNull();

    click("button-workspace-folder-data/tools");
    expect(q("button-files-crumb-data/tools")?.getAttribute("aria-current")).toBe("location");
    click("button-files-up");
    expect(q("workspace-file-data/passwords.txt")).not.toBeNull();
    click("button-files-crumb-top");
    expect(q("workspace-file-main.py")).not.toBeNull();
  });

  it("opens a program by its path and makes a new folder inside the open one", () => {
    const onOpen = vi.fn();
    const onNewFolder = vi.fn();
    const { q, click } = render(onOpen, onNewFolder);
    click("button-workspace-folder-data");
    click("button-workspace-folder-data/tools");
    click("button-workspace-open-data/tools/helper.py");
    expect(onOpen).toHaveBeenCalledWith("data/tools/helper.py");

    click("button-files-new-folder");
    const input = q("input-files-folder") as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "out");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { input.form!.requestSubmit(); });
    expect(onNewFolder).toHaveBeenCalledWith("data/tools/out");
  });
});
