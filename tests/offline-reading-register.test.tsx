// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OFFLINE_REGISTER_DELAY_MS, OfflineReading } from "@/components/offline-reading";

function stubServiceWorker() {
  const postMessage = vi.fn();
  const register = vi.fn(async () => ({}));
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(navigator, "serviceWorker", {
    value: { register, ready: Promise.resolve({ active: { postMessage } }) },
    configurable: true,
  });
  return { register, postMessage };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  Reflect.deleteProperty(navigator, "connection");
});

describe("OfflineReading", () => {
  it("registers /sw.js for /courses/ after a delay and asks it to save this lesson", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/courses/python-foundations/basics/input-output");
    const { register, postMessage } = stubServiceWorker();
    render(<OfflineReading />);
    expect(register).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(OFFLINE_REGISTER_DELAY_MS);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/courses/" });
    await vi.runAllTimersAsync();
    expect(postMessage).toHaveBeenCalledWith({ type: "save-lesson", path: "/courses/python-foundations/basics/input-output" });
  });

  it("does nothing in development, with Data Saver on, or when unmounted before the delay", async () => {
    vi.useFakeTimers();
    const { register } = stubServiceWorker();
    render(<OfflineReading />);
    await vi.advanceTimersByTimeAsync(OFFLINE_REGISTER_DELAY_MS);
    expect(register).not.toHaveBeenCalled();

    vi.stubEnv("NODE_ENV", "production");
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    render(<OfflineReading />);
    await vi.advanceTimersByTimeAsync(OFFLINE_REGISTER_DELAY_MS);
    expect(register).not.toHaveBeenCalled();
    Reflect.deleteProperty(navigator, "connection");

    const view = render(<OfflineReading />);
    view.unmount();
    await vi.advanceTimersByTimeAsync(OFFLINE_REGISTER_DELAY_MS);
    expect(register).not.toHaveBeenCalled();
  });

  it("is rendered by the lesson Read page only", () => {
    const lessonPage = readFileSync(resolve(process.cwd(), "src/app/courses/[course]/[module]/[lesson]/page.tsx"), "utf8");
    expect(lessonPage).toContain("<OfflineReading />");
    const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).not.toContain("OfflineReading");
  });
});
