import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NavXpBadge } from "../src/components/nav-xp-badge";
import { emitXpToast, XP_CHANNEL } from "../src/components/xp-toast";

describe("NavXpBadge and XP toast broadcast", () => {
  it("renders the level and XP with accessible labels and the XP page link", () => {
    const html = renderToStaticMarkup(<NavXpBadge initialXp={1250} />);
    expect(html).toContain('href="/xp"');
    expect(html).toContain("1,250");
    // 25 * 6 * 7 = 1,050 <= 1,250 < 1,400 = 25 * 7 * 8
    expect(html).toContain("Lv 6");
    // Named by its visible text plus a screen-reader suffix (label in name, WCAG 2.5.3).
    expect(html).not.toContain("aria-label=");
    expect(html).toContain('<span class="sr-only"> XP. View XP and level</span>');
    expect(html).toContain('data-testid="link-xp"');
  });

  describe("XP event dispatch and cross-tab BroadcastChannel", () => {
    const originalWindow = globalThis.window;
    const originalBroadcastChannel = globalThis.BroadcastChannel;

    beforeEach(() => {
      vi.restoreAllMocks();
    });

    afterEach(() => {
      globalThis.window = originalWindow;
      globalThis.BroadcastChannel = originalBroadcastChannel;
    });

    it("emits a same-tab CustomEvent and a tab-tagged BroadcastChannel message", () => {
      const dispatchedEvents: Event[] = [];
      const broadcastMessages: { channel: string; data: { amount: number; tab: string } }[] = [];
      const closeFn = vi.fn();

      class MockBroadcastChannel {
        name: string;
        constructor(name: string) {
          this.name = name;
        }
        postMessage(msg: { amount: number; tab: string }) {
          broadcastMessages.push({ channel: this.name, data: msg });
        }
        close() {
          closeFn();
        }
      }

      globalThis.window = { dispatchEvent: (e: Event) => (dispatchedEvents.push(e), true) } as unknown as Window & typeof globalThis;
      globalThis.BroadcastChannel = MockBroadcastChannel as unknown as typeof BroadcastChannel;

      emitXpToast(50, "Quiz check passed");

      expect(dispatchedEvents.length).toBe(1);
      const event = dispatchedEvents[0] as CustomEvent<{ amount: number; reason: string }>;
      expect(event.type).toBe("pylabs_xp_toast_event");
      expect(event.detail.amount).toBe(50);
      expect(event.detail.reason).toBe("Quiz check passed");

      expect(broadcastMessages).toHaveLength(1);
      expect(broadcastMessages[0].channel).toBe(XP_CHANNEL);
      expect(broadcastMessages[0].data.amount).toBe(50);
      expect(typeof broadcastMessages[0].data.tab).toBe("string");
      expect(closeFn).toHaveBeenCalled();
    });

    it("ignores zero, negative and fractional amounts (there are no penalties)", () => {
      const dispatchedEvents: Event[] = [];
      globalThis.window = { dispatchEvent: (e: Event) => (dispatchedEvents.push(e), true) } as unknown as Window & typeof globalThis;

      emitXpToast(0, "No award");
      emitXpToast(-20, "Penalty");
      emitXpToast(2.5, "Fraction");

      expect(dispatchedEvents.length).toBe(0);
    });
  });
});
