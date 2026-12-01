import type { ComponentProps } from "react";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";

/** The bell, drawn with the page and again inside the loaded panel. */
export function BellTrigger({ unread, open = false, ...rest }: ComponentProps<"button"> & { unread: number; open?: boolean }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      {...rest}
      aria-label={`Notifications (${unread} unread)`}
      data-testid="button-notification-bell"
      className={cn(
        "press relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground select-none hover:bg-muted hover:text-foreground",
        unread > 0 && "text-foreground",
        open && "bg-muted text-foreground",
      )}
    >
      <Bell size={18} aria-hidden="true" />
      {/* Compact unread count, no pulse, tucked into the button corner so
          the trigger keeps its shape when a new notification arrives. */}
      {unread > 0 ? (
        <span
          data-testid="badge-notification-count"
          className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-sm bg-danger px-1 text-xs font-semibold text-danger-foreground tabular-nums"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </button>
  );
}
