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
  const holding = useRef(false);
  const arrived = useRef<ComponentType<P & Opening> | null>(null);
  const [loaded, setLoaded] = useState<{ Control: ComponentType<P & Opening>; open: boolean } | null>(null);

  const show = () => {
    const Control = arrived.current;
    if (!Control) return;
    focused.current = host.current?.contains(document.activeElement) ?? false;
    setLoaded({ Control, open: pressed.current });
  };
  const start = () => {
    if (started.current) return;
    started.current = true;
    load().then(
      (Control) => {
        arrived.current = Control;
        if (!holding.current) show();
      },
      () => {
        // Offline or a replaced build: the next reach tries again.
        started.current = false;
      },
    );
  };
  /**
   * While a press is held down the trigger stays the one that was pressed. Swapped
   * between press and release, the menu would open, lose the focus the browser
   * gives to what was pressed, and shut again.
   */
  const hold = () => {
    pressed.current = true;
    holding.current = true;
    // A cached control can arrive with the pointer, before React has swapped it in: it waits too.
    setLoaded(null);
    start();
    const release = () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      // A click on the trigger comes first; without one the press was let go elsewhere.
      window.setTimeout(() => {
        if (!holding.current) return;
        holding.current = false;
        pressed.current = false;
        show();
      }, 0);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
  };
  const press = (event: MouseEvent) => {
    pressed.current = true;
    holding.current = false;
    // A click with no pointer behind it (detail 0) is Enter or Space.
    if (event.detail === 0) byKeyboard.current = true;
    start();
    show();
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
    <span ref={host} className="contents" onPointerEnter={start} onTouchStart={start} onFocus={start} onPointerDown={hold} onClick={press}>
      {children}
    </span>
  );
}
