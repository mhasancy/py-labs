import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  user: null as null | { id: number },
  allowed: true,
  createClass: vi.fn(),
  joinClass: vi.fn(),
  leaveClass: vi.fn(),
  removeClassMember: vi.fn(),
  renewClassCode: vi.fn(),
  deleteClass: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => mocks.allowed }));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/db/queries/classes", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/db/queries/classes")>();
  return {
    ...actual,
    createClass: mocks.createClass,
    joinClass: mocks.joinClass,
    leaveClass: mocks.leaveClass,
    removeClassMember: mocks.removeClassMember,
    renewClassCode: mocks.renewClassCode,
    deleteClass: mocks.deleteClass,
  };
});

import {
  createClassAction,
  deleteClassAction,
  joinClassAction,
  leaveClassAction,
  removeClassMemberAction,
  renewClassCodeAction,
} from "../../src/app/actions/classes";
import { CLASS_CODE_ALPHABET, newClassCode, normalizeClassCode, normalizeClassName } from "../../src/db/queries/classes";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

beforeEach(() => {
  mocks.user = { id: 7 };
  mocks.allowed = true;
  for (const fn of [mocks.createClass, mocks.joinClass, mocks.leaveClass, mocks.removeClassMember, mocks.renewClassCode, mocks.deleteClass]) fn.mockReset();
});

describe("class codes and names", () => {
  it("accepts only 8 characters from the unambiguous alphabet, ignoring case, spaces and dashes", () => {
    expect(normalizeClassCode(" abcd-2345 ")).toBe("ABCD2345");
    expect(normalizeClassCode("ABCD 2345")).toBe("ABCD2345");
    for (const bad of ["", "ABC", "ABCD23456", "ABCDO234", "ABCD1234", "ABCDI234", "ABCD'234", "ABCD%234"]) {
      expect(normalizeClassCode(bad)).toBeNull();
    }
  });

  it("makes codes from the alphabet only", () => {
    for (let index = 0; index < 200; index += 1) {
      const code = newClassCode();
      expect(code).toHaveLength(8);
      expect([...code].every((character) => CLASS_CODE_ALPHABET.includes(character))).toBe(true);
    }
  });

  it("trims names and refuses empty or long ones", () => {
    expect(normalizeClassName("  Class 9A  ")).toBe("Class 9A");
    expect(normalizeClassName("   ")).toBeNull();
    expect(normalizeClassName("x".repeat(81))).toBeNull();
  });
});

describe("class actions", () => {
  it("do nothing for a guest", async () => {
    mocks.user = null;
    expect((await createClassAction(null, form({ name: "A" }))).ok).toBe(false);
    expect((await joinClassAction(null, form({ code: "ABCD2345" }))).ok).toBe(false);
    await leaveClassAction(form({ classId: "1" }));
    await removeClassMemberAction(form({ classId: "1", memberId: "2" }));
    await renewClassCodeAction(form({ classId: "1" }));
    await deleteClassAction(form({ classId: "1" }));
    for (const fn of [mocks.createClass, mocks.joinClass, mocks.leaveClass, mocks.removeClassMember, mocks.renewClassCode, mocks.deleteClass]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("stop at the rate budget before any write", async () => {
    mocks.allowed = false;
    expect(await joinClassAction(null, form({ code: "ABCD2345" }))).toEqual({ ok: false, message: expect.stringContaining("Too many") });
    await deleteClassAction(form({ classId: "1" }));
    expect(mocks.joinClass).not.toHaveBeenCalled();
    expect(mocks.deleteClass).not.toHaveBeenCalled();
  });

  it("act as the signed-in account, never as an id from the form", async () => {
    await removeClassMemberAction(form({ classId: "3", memberId: "9", teacherId: "1" }));
    expect(mocks.removeClassMember).toHaveBeenCalledWith(7, 3, 9);
    await deleteClassAction(form({ classId: "3", teacherId: "1" }));
    expect(mocks.deleteClass).toHaveBeenCalledWith(7, 3);
    await leaveClassAction(form({ classId: "3", userId: "1" }));
    expect(mocks.leaveClass).toHaveBeenCalledWith(7, 3);
  });

  it("ignore ids that are not positive whole numbers", async () => {
    for (const classId of ["0", "-1", "1.5", "abc", "", "9007199254740993"]) {
      await deleteClassAction(form({ classId }));
      await renewClassCodeAction(form({ classId }));
    }
    expect(mocks.deleteClass).not.toHaveBeenCalled();
    expect(mocks.renewClassCode).not.toHaveBeenCalled();
  });

  it("refuse a malformed code without a lookup", async () => {
    expect((await joinClassAction(null, form({ code: "' OR 1=1 --" }))).ok).toBe(false);
    expect(mocks.joinClass).not.toHaveBeenCalled();
  });
});
