// @vitest-environment jsdom
/**
 * Note keys and the Notes page edit flow. Component behaviour in jsdom with the
 * Server Actions mocked; not a real browser or screen reader.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { LESSONS, MODULES } from "@/content";
import { NotesList, type NoteListItem } from "@/components/notes-list";
import { courseNoteKey, describeNoteKey, isNoteKey, moduleNoteKey } from "@/lib/note-context";
import { getMyNote, updateNote } from "@/app/actions/learn";

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions/learn", () => ({ getMyNote: vi.fn(), updateNote: vi.fn() }));

describe("note keys", () => {
  it("describes lesson, module, course and general keys", () => {
    expect(describeNoteKey(LESSONS[0].id)).toMatchObject({ kind: "lesson", label: LESSONS[0].title });
    expect(describeNoteKey(moduleNoteKey(MODULES[0].id))).toMatchObject({ kind: "module", label: MODULES[0].title });
    expect(describeNoteKey(courseNoteKey("python-foundations-v1"))).toMatchObject({ kind: "course", href: "/courses/python-foundations" });
    expect(describeNoteKey("general")).toEqual({ kind: "general", label: "General" });
    // A lesson with the id "general" would share the general note's row.
    expect(LESSONS.some((lesson) => lesson.id === "general")).toBe(false);
  });

  it("reads a key with no page as an older note and refuses new text for it", () => {
    for (const key of ["removed-lesson", "module:nope", "course:nope", "module:", ""]) {
      expect(describeNoteKey(key)).toEqual({ kind: "older", label: "Older note" });
      expect(isNoteKey(key)).toBe(false);
    }
    expect(isNoteKey(undefined)).toBe(false);
  });
});

describe("NotesList", () => {
  const note: NoteListItem = { id: 7, noteKey: "general", kind: "general", title: "General", body: "first words", updatedAt: Date.UTC(2026, 11, 1) };

  beforeEach(() => {
    vi.mocked(getMyNote).mockReset();
    vi.mocked(updateNote).mockReset().mockResolvedValue({ ok: true, data: { newAchievements: [] } });
  });
  afterEach(cleanup);

  it("edits a note in the dialog without fetching it and updates the row", async () => {
    render(<NotesList owner={1} notes={[note]} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit the note for General" }));
    const box = screen.getByRole("textbox", { name: "Note" });
    expect(box).toHaveProperty("value", "first words");
    fireEvent.change(box, { target: { value: "second words" } });
    fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(screen.getByTestId("text-note-status").textContent).toBe("Saved"));
    expect(updateNote).toHaveBeenCalledWith("general", "second words");
    expect(getMyNote).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByText("second words")).toBeTruthy();
  });

  it("keeps an unsaved draft after Escape, for the same learner only", () => {
    const view = render(<NotesList owner={2} notes={[note]} />);
    const edit = () => fireEvent.click(screen.getByRole("button", { name: "Edit the note for General" }));
    edit();
    fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "half written" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    edit();
    expect(screen.getByRole("textbox", { name: "Note" })).toHaveProperty("value", "half written");
    view.unmount();
    render(<NotesList owner={3} notes={[note]} />);
    edit();
    expect(screen.getByRole("textbox", { name: "Note" })).toHaveProperty("value", "first words");
  });

  it("deletes only after confirming", async () => {
    render(<NotesList owner={1} notes={[note]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete the note for General" }));
    expect(updateNote).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("button-confirm-delete-note"));
    await waitFor(() => expect(screen.getByText("No notes yet")).toBeTruthy());
    expect(updateNote).toHaveBeenCalledWith("general", "");
  });
});
