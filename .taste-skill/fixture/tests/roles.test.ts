/**
 * The admin rule: exactly one address may hold the "admin" role.
 *
 * These tests pin the fix for the bug where the first Google visitor on an
 * empty database was silently promoted to administrator.
 */
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  isAdminEmail,
  operatorEmail,
  roleForNewAccount,
} from "@/lib/roles";

const ENV = "ADMIN_EMAIL";

afterEach(() => {
  delete process.env[ENV];
});

describe("operatorEmail", () => {
  it("has no implicit production operator", () => {
    expect(operatorEmail()).toBe("");
  });

  it("honours ADMIN_EMAIL and normalises case and whitespace", () => {
    expect(operatorEmail("  Operator@Example.COM \n")).toBe(
      "operator@example.com",
    );
  });

  it("resolves from Cloudflare context symbol if process.env is unset", () => {
    const sym = Symbol.for("__cloudflare-context__");
    const g = globalThis as unknown as Record<symbol, unknown>;
    g[sym] = { env: { ADMIN_EMAIL: "cf-operator@example.com" } };
    try {
      expect(operatorEmail()).toBe("cf-operator@example.com");
      expect(isAdminEmail("cf-operator@example.com")).toBe(true);
    } finally {
      delete g[sym];
    }
  });
});

describe("roleForNewAccount", () => {
  it("makes a learner out of everyone who is not the operator", () => {
    const configured = "operator@example.com";
    expect(roleForNewAccount("operator@example.com", configured)).toBe("admin");
    expect(roleForNewAccount("student1@gmail.com", configured)).toBe("learner");
    expect(roleForNewAccount("admin@attacker.com", configured)).toBe("learner");
  });

  it("never grants admin for being first — order of arrival is irrelevant", () => {
    // The old bug: countUsers() === 0 made whoever signed in first an admin.
    expect(roleForNewAccount("random.visitor@gmail.com")).toBe("learner");
  });

  it("matches the operator case-insensitively and trims padding", () => {
    process.env[ENV] = "operator@example.com";
    expect(roleForNewAccount("  Operator@Example.COM ")).toBe("admin");
  });

  it("follows ADMIN_EMAIL when it is reconfigured", () => {
    process.env[ENV] = "owner@mydomain.dev";
    expect(roleForNewAccount("owner@mydomain.dev")).toBe("admin");
    expect(roleForNewAccount("previous@example.com")).toBe("learner");
  });
});

describe("isAdminEmail", () => {
  it("is exact, not a prefix or substring match", () => {
    expect(isAdminEmail("operator@example.com.evil.io", "operator@example.com")).toBe(false);
    expect(isAdminEmail("xoperator@example.com", "operator@example.com")).toBe(false);
  });

  it("rejects empty and malformed input", () => {
    expect(isAdminEmail("")).toBe(false);
    expect(isAdminEmail("not-an-email")).toBe(false);
  });
});

describe("placeholder operator addresses (F020)", () => {
  it("never treats a username-derived placeholder address as the operator", () => {
    for (const configured of ["operator@accounts.invalid", "Operator@PyLabs.local"]) {
      expect(isAdminEmail("operator@accounts.invalid", configured)).toBe(false);
      expect(isAdminEmail("operator@pylabs.local", configured)).toBe(false);
      expect(roleForNewAccount(configured.toLowerCase(), configured)).toBe("learner");
    }
  });

  it("still accepts an ordinary reserved test domain", () => {
    expect(isAdminEmail("operator@example.invalid", "operator@example.invalid")).toBe(true);
  });
});
