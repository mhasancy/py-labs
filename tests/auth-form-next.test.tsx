// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { AuthForm } from "@/components/auth-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/signin" }));

const action = async () => ({ ok: false as const, message: "no" });

afterEach(() => window.history.replaceState(null, "", "/"));

// Every /signin?next=... and /signup?next=... link shares one stored page
// (src/lib/guest-html-cache.ts, CPU limit work 2026-12-21), so the server HTML
// must not depend on `next`; the browser adds it from the address.
describe("where the sign-in form sends a learner afterwards", () => {
  it("renders on the server without a next field", () => {
    for (const mode of ["signin", "signup"] as const) {
      const html = renderToString(<AuthForm mode={mode} action={action} googleEnabled />);
      expect(html).not.toContain('name="next"');
    }
  });
  it("takes next from the address in the browser, for the form and the Google button", () => {
    window.history.replaceState(null, "", "/signin?next=%2Fcourses%2Fpython-foundations%2Fbasics");
    const { container } = render(<AuthForm mode="signin" action={action} googleEnabled />);
    const fields = [...container.querySelectorAll<HTMLInputElement>('input[name="next"]')];
    expect(fields).toHaveLength(2);
    for (const field of fields) expect(field.value).toBe("/courses/python-foundations/basics");
  });
  it("adds no field when the address has no next", () => {
    window.history.replaceState(null, "", "/signup");
    const { container } = render(<AuthForm mode="signup" action={action} />);
    expect(container.querySelector('input[name="next"]')).toBeNull();
  });
});
