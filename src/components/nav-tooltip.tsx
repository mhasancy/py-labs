"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Side = "top" | "right" | "bottom" | "left";

const OPEN_DELAY_MS = 250;
/** Room kept between the label and the edge of the screen. */
const EDGE = 8;

/**
 * A small, themed label for compact header controls. It also opens on keyboard
 * focus, so icon-only links do not depend on pointer hover for their meaning.
 * A few lines of measuring instead of a positioning library, because it is in
 * the header of every page. Escape closes it, and a press on the control does.
 */
export function NavTooltip({
  label,
  children,
  side = "bottom",
  sideOffset = 7,
}: {
  label: string;
  children: ReactNode;
  side?: Side;
  sideOffset?: number;
}) {
  const id = useId();
  const host = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const [open, setOpen] = useState(false);

  const trigger = () => host.current?.firstElementChild ?? null;
  const show = (delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const target = trigger();
    const node = tip.current;
    if (!open || !target || !node) return;
    const at = target.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = node;
    const across = side === "left" || side === "right";
    const left = across ? (side === "left" ? at.left - width - sideOffset : at.right + sideOffset) : at.left + (at.width - width) / 2;
    const top = across ? at.top + (at.height - height) / 2 : side === "top" ? at.top - height - sideOffset : at.bottom + sideOffset;
    node.style.left = `${Math.round(Math.min(Math.max(EDGE, left), window.innerWidth - width - EDGE))}px`;
    node.style.top = `${Math.round(Math.min(Math.max(EDGE, top), window.innerHeight - height - EDGE))}px`;
    target.setAttribute("aria-describedby", id);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const away = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", away, { passive: true });
    return () => {
      target.removeAttribute("aria-describedby");
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", away);
    };
  }, [open, id, side, sideOffset, label]);

  return (
    <span
      ref={host}
      className="contents"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") show(OPEN_DELAY_MS);
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) show(0);
      }}
      onBlur={hide}
    >
      {children}
      {open
        ? createPortal(
            <span
              ref={tip}
              id={id}
              role="tooltip"
              className="pointer-events-none fixed z-(--layer-tooltip) w-max max-w-64 rounded-sm bg-foreground px-2.5 py-1 text-sm text-balance text-background"
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
