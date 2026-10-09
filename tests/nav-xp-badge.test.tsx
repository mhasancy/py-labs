import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NavXpBadge } from "../src/components/nav-xp-badge";
import { emitXpToast, XP_CHANNEL } from "../src/components/xp-toast";

describe("NavXpBadge and XP toast broadcast", () => {
  it("renders initial XP formatted correctly with accessible labels and links", () => {
    const html = renderToStaticMarkup(<NavXpBadge initialXp={1250} />);
    expect(html).toContain('href="/xp"');
    expect(html).toContain("1,250");
    expect(html).toContain('aria-label="1,250 XP — View XP Tracker"');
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

    it("emits both same-tab CustomEvent and cross-tab BroadcastChannel message", () => {
      const dispatchedEvents: Event[] = [];
      const broadcastMessages: unknown[] = [];
      const closeFn = vi.fn();

      class MockBroadcastChannel {
        name: string;
        constructor(name: string) {
          this.name = name;
        }
        postMessage(msg: unknown) {
          broadcastMessages.push({ channel: this.name, data: msg });
        }
        close() {
          closeFn();
        }
      }

      const mockWindow = {
        dispatchEvent: (e: Event) => {
          dispatchedEvents.push(e);
          return true;
        },
      };

      globalThis.window = mockWindow as unknown as Window & typeof globalThis;
      globalThis.BroadcastChannel = MockBroadcastChannel as unknown as typeof BroadcastChannel;

      emitXpToast(50, "Quiz check passed");

      expect(dispatchedEvents.length).toBe(1);
      const event = dispatchedEvents[0] as CustomEvent<{ amount: number; reason: string }>;
      expect(event.type).toBe("pylabs_xp_toast_event");
      expect(event.detail.amount).toBe(50);
      expect(event.detail.reason).toBe("Quiz check passed");

      expect(broadcastMessages.length).toBe(1);
      expect(broadcastMessages[0]).toEqual({
        channel: XP_CHANNEL,
        data: { amount: 50 },
      });
      expect(closeFn).toHaveBeenCalled();
    });

    it("ignores zero or negative amount when emitXpToast is invoked with 0", () => {
      const dispatchedEvents: Event[] = [];
      const mockWindow = {
        dispatchEvent: (e: Event) => {
          dispatchedEvents.push(e);
          return true;
        },
      };

      globalThis.window = mockWindow as unknown as Window & typeof globalThis;

      emitXpToast(0, "No award");

      expect(dispatchedEvents.length).toBe(0);
    });
  });
});
