"use client";

import type { ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * A small, themed label for compact header controls. It also opens on keyboard
 * focus, so icon-only links do not depend on pointer hover for their meaning.
 */
export function NavTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={7}>
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
