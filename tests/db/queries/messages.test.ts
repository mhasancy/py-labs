/** One-time messages (migration 0037) against real migrated SQLite. */
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("messages");
const messages = await import("@/db/queries/messages");
afterAll(() => fixture.close());

const pending = (userId: number) =>
  (fixture.sqlite.prepare("SELECT pending_messages AS n FROM users WHERE id = ?").get(userId) as { n: number }).n;

describe("one-time messages", () => {
  it("counts a sent message as pending and refuses an inactive or missing learner", async () => {
    expect(pending(1)).toBe(0);
    expect(await messages.sendMessage({ userId: 1, body: "Fixed, thanks." })).toBe(true);
    expect(pending(1)).toBe(1);
    fixture.sqlite.prepare("UPDATE users SET active = 0 WHERE id = 4").run();
    expect(await messages.sendMessage({ userId: 4, body: "Hello" })).toBe(false);
    expect(await messages.sendMessage({ userId: 999, body: "Hello" })).toBe(false);
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM user_messages WHERE user_id IN (4, 999)").get()).toEqual({ n: 0 });
    expect(pending(4)).toBe(0);
  });

  it("claims at most five, oldest first, never twice, and settles the counter", async () => {
    for (let index = 2; index <= 7; index += 1) await messages.sendMessage({ userId: 1, body: `Message ${index}` });
    expect(pending(1)).toBe(7);
    const first = await messages.claimMessages(1);
    expect(first).toHaveLength(messages.MESSAGE_CLAIM_LIMIT);
    expect(first.map((message) => message.body)).toEqual(["Fixed, thanks.", "Message 2", "Message 3", "Message 4", "Message 5"]);
    expect(pending(1)).toBe(2);
    const second = await messages.claimMessages(1);
    expect(second.map((message) => message.body)).toEqual(["Message 6", "Message 7"]);
    expect(pending(1)).toBe(0);
    expect(await messages.claimMessages(1)).toEqual([]);
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM user_messages WHERE user_id = 1 AND shown_at IS NULL").get()).toEqual({ n: 0 });
  });

  it("never claims another learner's messages", async () => {
    await messages.sendMessage({ userId: 2, body: "For learner two" });
    expect(await messages.claimMessages(3)).toEqual([]);
    expect(pending(2)).toBe(1);
    expect((await messages.claimMessages(2)).map((message) => message.body)).toEqual(["For learner two"]);
  });

  it("links a feedback reply, keeps it when the feedback is deleted and leaves with the learner", async () => {
    const feedbackId = Number(fixture.sqlite.prepare("INSERT INTO feedback (user_id, message, created_at) VALUES (3, 'Broken button', ?)").run(Date.now()).lastInsertRowid);
    expect(await messages.feedbackAuthor(feedbackId)).toBe(3);
    expect(await messages.feedbackAuthor(feedbackId + 1000)).toBeUndefined();
    expect(await messages.sendMessage({ userId: 3, body: "Fixed now.", feedbackId })).toBe(true);
    fixture.sqlite.prepare("PRAGMA foreign_keys = ON").run();
    fixture.sqlite.prepare("DELETE FROM feedback WHERE id = ?").run(feedbackId);
    expect(fixture.sqlite.prepare("SELECT feedback_id FROM user_messages WHERE user_id = 3").get()).toEqual({ feedback_id: null });
    fixture.sqlite.prepare("DELETE FROM users WHERE id = 3").run();
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM user_messages WHERE user_id = 3").get()).toEqual({ n: 0 });
  });

  it("refuses an empty or oversized body in the table itself", () => {
    const insert = fixture.sqlite.prepare("INSERT INTO user_messages (user_id, body, created_at) VALUES (2, ?, ?)");
    expect(() => insert.run("", Date.now())).toThrow(/CHECK/);
    expect(() => insert.run("x".repeat(2001), Date.now())).toThrow(/CHECK/);
  });
});
