/**
 * R5 notifications page (Run it): the hero, the filter pills and the cards,
 * rendered to static markup. Server actions are stubbed; this proves markup,
 * not browser behaviour.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/notifications", () => ({
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
  clearNotificationAction: vi.fn(),
  clearAllNotificationsAction: vi.fn(),
}));

const { NotificationsPageClient } = await import("../src/components/notifications-page-client");

const item = (id: number, isRead: boolean) => ({
  id,
  userId: 1,
  title: `Notice ${id}`,
  message: "Body",
  link: null,
  type: "announcement",
  version: null,
  createdAt: 1_790_000_000_000,
  isRead,
});

describe("NotificationsPageClient (R5)", () => {
  it("gives a learner the inbox window, both actions and pressed-state filter pills", () => {
    const html = renderToStaticMarkup(
      <NotificationsPageClient initialNotifications={[item(1, false), item(2, true)]} initialUnreadCount={1} isSignedIn />,
    );
    expect(html).toContain("Notifications</h1>");
    expect(html).toContain('aria-labelledby="notifications-title"');
    expect(html).toContain("unread of");
    expect(html).toContain('data-testid="button-mark-all-read-page"');
    expect(html).toContain('data-testid="button-clear-all-page"');
    expect(html).toContain('data-testid="tab-filter-all"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    // The count on the active pill was text-primary-foreground on bg-primary-foreground (invisible).
    expect(html).not.toContain("bg-primary-foreground text-primary-foreground");
    expect(html).toContain('data-testid="notification-card-1"');
  });

  it("shows a guest the public announcements panel and a sign-in pill, with no mutations", () => {
    const html = renderToStaticMarkup(
      <NotificationsPageClient initialNotifications={[item(3, true)]} initialUnreadCount={0} isSignedIn={false} />,
    );
    expect(html).toContain("public announcements");
    expect(html).toContain('href="/signin?next=/notifications"');
    expect(html).not.toContain("button-clear-all-page");
    expect(html).not.toContain("btn-clear-3");
  });
});
