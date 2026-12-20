import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The header's menu buttons, in one place: the plain ones drawn with the page
 * (menus.tsx) and the ones inside the loaded menus (menu-panels.tsx) are the same.
 */
export type ProfileMenuUser = { name: string; role: string; handle: string };

const TRIGGER =
  "shell-link inline-flex h-9 cursor-pointer select-none items-center gap-1 text-sm font-medium outline-hidden transition-colors duration-(--motion-quick) ease-crisp";

export function MoreTrigger({ active, open = false, ...rest }: ComponentProps<"button"> & { active: boolean; open?: boolean }) {
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      {...rest}
      className={cn(TRIGGER, active || open ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
      data-active={active ? "true" : undefined}
      data-testid="button-more-menu"
    >
      {/* Below 1280px the header is tight, so the button keeps its first word. */}
      <span>
        Practice<span className="max-xl:hidden"> and reference</span>
      </span>
      <ChevronDown size={13} aria-hidden="true" className={cn("transition-transform duration-(--motion-quick) ease-crisp", open && "rotate-180")} />
    </button>
  );
}

export function ProfileTrigger({ user, open = false, ...rest }: ComponentProps<"button"> & { user: ProfileMenuUser; open?: boolean }) {
  const firstName = user.name.trim().split(/\s+/)[0] || "Learner";
  const initial = firstName[0]?.toUpperCase() ?? "L";
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      {...rest}
      className={cn(
        "tap inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-md border border-input bg-transparent py-1 pl-1 pr-2 text-sm font-medium text-foreground outline-hidden transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted",
        open && "border-primary-border",
      )}
      data-testid="link-account"
      aria-label={`Account menu for ${initial} ${user.name}`}
    >
      <span aria-hidden="true" className="flex size-6.5 shrink-0 items-center justify-center rounded-sm bg-primary text-xs font-bold text-primary-foreground">
        {initial}
      </span>
      {/* The space keeps axe's visible text ("A Name") inside the label. */}
      {" "}
      <span className="hidden max-w-24 truncate xl:inline">{firstName}</span>
      <ChevronDown size={13} aria-hidden="true" className={cn("text-muted-foreground transition-transform duration-(--motion-quick) ease-crisp", open && "rotate-180")} />
    </button>
  );
}
