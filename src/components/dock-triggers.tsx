import type { ComponentProps } from "react";
import { MessageSquarePlus, NotebookPen, Type } from "lucide-react";

/** The tool dock's buttons, drawn with the page and again inside the loaded panels. */
export function FeedbackTrigger({ open = false, ...rest }: ComponentProps<"button"> & { open?: boolean }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      {...rest}
      aria-label="Send feedback"
      aria-expanded={open}
      aria-controls={open ? "feedback-panel" : undefined}
      data-testid="button-feedback-collapsed"
      className="dock-button relative"
    >
      <MessageSquarePlus size={16} aria-hidden="true" />
      <span className="dock-label" aria-hidden="true">
        Feedback
      </span>
    </button>
  );
}

export function NotesTrigger({ open = false, ...rest }: ComponentProps<"button"> & { open?: boolean }) {
  return (
    <button type="button" aria-haspopup="dialog" {...rest} aria-label="Notes" aria-expanded={open} data-testid="button-notes" className="dock-button relative">
      <NotebookPen size={16} aria-hidden="true" />
      <span className="dock-label" aria-hidden="true">
        Notes
      </span>
    </button>
  );
}

export function TextSizeTrigger(props: ComponentProps<"button">) {
  return (
    <button type="button" aria-haspopup="dialog" aria-expanded={false} {...props} aria-label="Text size" className="dock-button relative">
      <Type size={16} aria-hidden="true" />
      <span className="dock-label" aria-hidden="true">
        Text size
      </span>
    </button>
  );
}
