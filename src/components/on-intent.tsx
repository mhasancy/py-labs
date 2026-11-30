"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from "react";

/**
 * What a control loaded on demand accepts: open at once when it was pressed
 * before it arrived, and whether that press came from the keyboard (a menu then
 * moves focus to its first item, as it does when opened by key once loaded).
 */
export type Opening = { defaultOpen?: boolean; openedByKeyboard?: boolean };

/**
 * Shows a plain trigger and loads the real control (a menu, a popover and the
 * library behind it) when the visitor reaches for it: pointer over, touch,
 * keyboard focus or a press. Nothing a page does not use is downloaded or run.
 * The trigger must look and be named exactly like the loaded one, so the swap
 * cannot be seen, and focus is carried across it.
 */
export function OnIntent<P extends object>({
  load,
  props,
  when = false,
  children,
}: {
  load: () => Promise<ComponentType<P & Opening>>;
  props: P;
  /** Loads without being reached for, for example when another tab reports news. */
  when?: boolean;
  children: ReactNode;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  const pressed = useRef(false);
  const byKeyboard = useRef(false);
  const focused = useRef(false);
  const [loaded, setLoaded] = useState<{ Control: ComponentType<P & Opening>; open: boolean } | null>(null);

  const start = () => {
    if (started.current) return;
    started.current = true;
    load().then(
      (Control) => {
        focused.current = host.current?.contains(document.activeElement) ?? false;
        setLoaded({ Control, open: pressed.current });
      },
      () => {
        // Offline or a replaced build: the next reach tries again.
        started.current = false;
      },
    );
  };
  const press = (event?: MouseEvent) => {
    pressed.current = true;
    // A click with no pointer behind it (detail 0) is Enter or Space.
    if (event?.type === "click" && event.detail === 0) byKeyboard.current = true;
    // A cached control can arrive between the focus that fetched it and this
    // press, before React has swapped it in: open the pending one instead.
    setLoaded((pending) => (pending && !pending.open ? { ...pending, open: true } : pending));
    start();
  };

  useEffect(() => {
    if (when) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when]);

  useLayoutEffect(() => {
    // An open control owns focus: taking it back to the trigger would close a
    // non-modal menu the moment it appears.
    if (loaded && !loaded.open && focused.current) host.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [loaded]);

  if (loaded) {
    const { Control, open } = loaded;
    return (
      <span ref={host} className="contents">
        <Control {...props} defaultOpen={open} openedByKeyboard={open && byKeyboard.current} />
      </span>
    );
  }
  return (
    <span ref={host} className="contents" onPointerEnter={start} onTouchStart={start} onFocus={start} onPointerDown={press} onClick={press}>
      {children}
    </span>
  );
}
