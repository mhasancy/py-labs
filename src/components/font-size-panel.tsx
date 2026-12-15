"use client";

import React, { useState } from "react";
import {
  Type,
  Minus,
  Plus,
  RotateCcw,
  Globe,
  FileText,
  Check,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui";
import { TextSizeTrigger } from "@/components/dock-triggers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { useFontSize } from "@/components/font-size-provider";
import { FONT_SCALE_PRESETS, formatFontScale } from "@/lib/font-size";
import { cn } from "@/lib/utils";

export interface FontSizeControlProps {
  variant?: "nav" | "inline" | "floating";
  className?: string;
}

/** Every variant of the text size control. The dock loads it on demand (font-size-control.tsx). */
export function FontSizePanel({
  variant = "nav",
  className = "",
  defaultOpen = false,
}: FontSizeControlProps & { defaultOpen?: boolean }) {
  const {
    currentScale,
    scope,
    isLocalOverride,
    canIncrease,
    canDecrease,
    canReset,
    increase,
    decrease,
    reset,
    setScale,
    setScope,
  } = useFontSize();

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const formattedCurrent = formatFontScale(currentScale);

  // 1. Inline Variant: For lesson headers and page action bars
  if (variant === "inline") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-1 shadow-none",
          className,
        )}
        role="group"
        aria-label="Font size controls"
      >
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground pr-1">
          <Type className="size-3.5 text-primary-text" />
          <span className="font-semibold text-foreground">{formattedCurrent}</span>
        </span>

        {/* Scope selector pill */}
        <div className="flex rounded-md border border-border-subtle bg-muted p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setScope("global")}
            className={cn(
              "flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-medium transition cursor-pointer select-none",
              scope === "global"
                ? "bg-card text-primary-text font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
            title="Changes apply to all pages globally"
          >
            <Globe className="size-3" />
            <span>Global</span>
          </button>
          <button
            type="button"
            onClick={() => setScope("local")}
            className={cn(
              "flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-medium transition cursor-pointer select-none",
              scope === "local"
                ? "bg-card text-primary-text font-semibold"
                : "text-muted-foreground hover:text-foreground",
            )}
            title="Changes apply to this page only"
          >
            <FileText className="size-3" />
            <span>This page</span>
          </button>
        </div>

        {/* Action Buttons: Decrease, Reset, Increase */}
        <div className="flex items-center gap-0.5 pl-1 border-l border-border-subtle">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={decrease}
            disabled={!canDecrease}
            className="size-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Decrease font size"
            title="Decrease font size"
          >
            <Minus className="size-3.5" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reset}
            disabled={!canReset}
            className="h-7 px-1.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label={
              scope === "local"
                ? "Reset to global font size"
                : "Reset font size to 100%"
            }
            title={
              scope === "local"
                ? "Reset to global font size"
                : "Reset font size to 100%"
            }
          >
            <RotateCcw className="size-3 mr-0.5" />
            <span>Reset</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={increase}
            disabled={!canIncrease}
            className="size-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Increase font size"
            title="Increase font size"
          >
            <Plus className="size-3.5" />
          </Button>
        </div>
      </div>
    );
  }

  // 2. Dock variant: in the tool dock beside feedback and back to top.
  if (variant === "floating") {
    return (
      <div className={className}>
        <Popover
          open={isOpen}
          onOpenChange={(next) => {
            setIsOpen(next);
            if (next) {
              document.body.setAttribute("data-popover-open", "true");
            } else {
              document.body.removeAttribute("data-popover-open");
            }
          }}
        >
          <PopoverTrigger asChild>
            <TextSizeTrigger />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="top"
            sideOffset={12}
            style={{ zoom: "calc(1 / var(--font-scale, 1))" }}
            className="w-72 p-4 rounded-lg border border-border bg-popover shadow-card z-(--layer-overlay)"
          >
            {/* Header */}
            <div
              className="flex items-center justify-between pb-2 mb-2 border-b border-border"
            >
              <div className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                <Type className="size-3.5 text-primary-text" />
                <span>Text size</span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {formattedCurrent}
              </span>
            </div>

            {/* Scope tabs */}
            <div
              className="mb-3"
            >
              <span className="block text-sm text-muted-foreground mb-1.5">
                Apply to
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1 text-xs">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setScope("global");
                  }}
                  className={cn(
                    "flex min-h-9 items-center justify-center gap-1.5 rounded-sm font-medium transition cursor-pointer select-none",
                    scope === "global"
                      ? "bg-card text-primary-text font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  title="Scale text on every page"
                >
                  <Globe className="size-3" />
                  <span>All pages</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setScope("local");
                  }}
                  className={cn(
                    "flex min-h-9 items-center justify-center gap-1.5 rounded-sm font-medium transition cursor-pointer select-none",
                    scope === "local"
                      ? "bg-card text-primary-text font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  title="Override text size on this page only"
                >
                  <FileText className="size-3" />
                  <span>This page</span>
                </button>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {scope === "global"
                  ? "Changes apply to all pages."
                  : "Overrides size on the current page only."}
              </p>
            </div>

            {/* Stepper buttons */}
            <div
              className="flex items-center justify-between gap-1 mb-3"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  decrease();
                }}
                disabled={!canDecrease}
                className="flex-1 gap-1 h-8 cursor-pointer"
                aria-label="Decrease font size"
              >
                <Minus className="size-3.5" />
                <span>A-</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  reset();
                }}
                disabled={!canReset}
                className="px-3 text-xs h-8 text-muted-foreground hover:text-foreground cursor-pointer"
                title={
                  scope === "local"
                    ? "Clear per-page override"
                    : "Reset to 100%"
                }
              >
                <RotateCcw className="size-3 mr-1" />
                <span>Reset</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  increase();
                }}
                disabled={!canIncrease}
                className="flex-1 gap-1 h-8 cursor-pointer"
                aria-label="Increase font size"
              >
                <Plus className="size-3.5" />
                <span>A+</span>
              </Button>
            </div>

            {/* Presets */}
            <div
              className="grid grid-cols-4 gap-1 pt-1.5 border-t border-border-subtle"
            >
              {FONT_SCALE_PRESETS.map((p) => {
                const isSelected = Math.abs(currentScale - p.scale) < 0.03;
                return (
                  <button
                    key={p.scale}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setScale(p.scale);
                    }}
                    className={cn(
                      "min-h-9 rounded-sm text-center text-xs transition cursor-pointer select-none",
                      isSelected
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-muted text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Status Note */}
            <p
              className="mt-3 text-xs text-muted-foreground flex items-center justify-between"
            >
              <span>
                {scope === "local"
                  ? isLocalOverride
                    ? "Custom size for this page"
                    : "Using global size on this page"
                  : "Applies to every page"}
              </span>
              <span className="text-success-text flex items-center gap-0.5 font-medium">
                <Check className="size-3" /> Saved
              </span>
            </p>
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  // 3. Nav Variant: EXACT match to NavDropdown (Quizzes & Resources)
  // Uses DropdownMenu, DropdownMenuTrigger, and DropdownMenuContent for the exact same animations
  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-(--motion-quick) outline-hidden cursor-pointer select-none",
          isOpen
            ? "text-primary-text bg-primary-subtle font-semibold"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
          className,
        )}
        aria-label="Text size menu"
        data-testid="button-font-size-nav"
      >
        <Type className="size-3.5 text-muted-foreground" />
        <span>{formattedCurrent}</span>
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-(--motion-quick) ease-crisp text-muted-foreground",
            isOpen && "rotate-180 text-primary-text",
          )}
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-72 p-3 rounded-lg border border-border bg-popover shadow-card z-(--layer-overlay)"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between pb-2 mb-2 border-b border-border"
        >
          <div className="flex items-center gap-1.5 text-base font-semibold text-foreground">
            <Type className="size-3.5 text-primary-text" />
            <span>Text size</span>
          </div>
          <span className="text-sm font-semibold tabular-nums text-foreground">
            {formattedCurrent}
          </span>
        </div>

        {/* Two options: Global vs Local */}
        <div
          className="mb-3"
        >
          <span className="block text-sm text-muted-foreground mb-1.5">
            Apply to
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1 text-xs">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setScope("global");
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md py-1 font-medium transition cursor-pointer select-none",
                scope === "global"
                  ? "bg-card text-primary-text font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Globe className="size-3" />
              <span>All pages</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setScope("local");
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md py-1 font-medium transition cursor-pointer select-none",
                scope === "local"
                  ? "bg-card text-primary-text font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <FileText className="size-3" />
              <span>This page only</span>
            </button>
          </div>
        </div>

        {/* Stepper Controls: Decrease, Reset, Increase */}
        <div
          className="flex items-center justify-between gap-1 mb-3"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              decrease();
            }}
            disabled={!canDecrease}
            className="flex-1 gap-1 h-8 cursor-pointer"
            aria-label="Decrease font size"
          >
            <Minus className="size-3.5" />
            <span>A-</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              reset();
            }}
            disabled={!canReset}
            className="px-3 text-xs h-8 text-muted-foreground hover:text-foreground cursor-pointer"
            title={
              scope === "local"
                ? "Reset this page to global font size"
                : "Reset global font size to 100%"
            }
          >
            <RotateCcw className="size-3 mr-1" />
            <span>Reset</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              increase();
            }}
            disabled={!canIncrease}
            className="flex-1 gap-1 h-8 cursor-pointer"
            aria-label="Increase font size"
          >
            <Plus className="size-3.5" />
            <span>A+</span>
          </Button>
        </div>

        {/* Quick Presets */}
        <div
          className="grid grid-cols-4 gap-1 pt-1.5 border-t border-border-subtle"
        >
          {FONT_SCALE_PRESETS.map((p) => {
            const isSelected = Math.abs(currentScale - p.scale) < 0.03;
            return (
              <button
                key={p.scale}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setScale(p.scale);
                }}
                className={cn(
                  "min-h-9 rounded-sm text-center text-xs transition cursor-pointer select-none",
                  isSelected
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-muted text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Status Note */}
        <p
          className="mt-3 text-xs text-muted-foreground flex items-center justify-between"
        >
          <span>
            {scope === "local"
              ? isLocalOverride
                ? "Custom for this page"
                : "Using global setting"
              : "Applies to all pages"}
          </span>
          <span className="text-success-text flex items-center gap-0.5 font-medium">
            <Check className="size-3" /> Saved
          </span>
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
