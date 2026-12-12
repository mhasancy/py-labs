// @vitest-environment jsdom
import type { ReactElement, ReactNode } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LINKEDIN_ADD_PROFILE, linkedInAddCertificationUrl } from "../src/lib/linkedin";

const ID = "12345678-1234-4234-8234-123456789abc";
const VERIFY = `https://pylabs.mahadi.net/certificate/verify/${ID}`;

describe("LinkedIn Add to profile link (WI-24)", () => {
  it("fills every certification field from the issuance", () => {
    const url = new URL(linkedInAddCertificationUrl({ courseName: "Python Foundations", issuedAt: Date.UTC(2026, 11, 10), verifyUrl: VERIFY, certId: ID }));
    expect(`${url.origin}${url.pathname}`).toBe(LINKEDIN_ADD_PROFILE);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: "CERTIFICATION_NAME",
      name: "Python Foundations (PyLabs)",
      organizationName: "PyLabs",
      issueYear: "2026",
      issueMonth: "12",
      certUrl: VERIFY,
      certId: ID,
    });
  });

  it("encodes special characters so a course name cannot add a parameter", () => {
    const raw = linkedInAddCertificationUrl({ courseName: "Data & Files #1?x=y", issuedAt: 0, verifyUrl: VERIFY, certId: ID });
    expect(raw).not.toContain("& Files");
    const params = new URL(raw).searchParams;
    expect(params.get("name")).toBe("Data & Files #1?x=y (PyLabs)");
    expect(params.has("x")).toBe(false);
  });

  it("gives months 1 to 12 in UTC", () => {
    for (let month = 0; month < 12; month += 1) {
      const issueMonth = new URL(linkedInAddCertificationUrl({ courseName: "C", issuedAt: Date.UTC(2026, month, 1), verifyUrl: VERIFY, certId: ID })).searchParams.get("issueMonth");
      expect(issueMonth).toBe(String(month + 1));
    }
    // The last instant of a year is still December in UTC.
    expect(new URL(linkedInAddCertificationUrl({ courseName: "C", issuedAt: Date.UTC(2026, 11, 31, 23, 59), verifyUrl: VERIFY, certId: ID })).searchParams.get("issueMonth")).toBe("12");
  });
});

describe("Share button", () => {
  afterEach(() => { cleanup(); Reflect.deleteProperty(navigator, "share"); });

  it("is hidden where the browser has no Web Share API", async () => {
    const { ShareCertificateButton } = await import("../src/components/share-certificate-button");
    render(<ShareCertificateButton path={`/certificate/verify/${ID}`} courseName="Python Foundations" />);
    expect(screen.queryByTestId("button-share-certificate")).toBeNull();
  });

  it("shares the full verification address where it exists", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const { ShareCertificateButton } = await import("../src/components/share-certificate-button");
    render(<ShareCertificateButton path={`/certificate/verify/${ID}`} courseName="Python Foundations" />);
    await act(async () => { screen.getByTestId("button-share-certificate").click(); });
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `${window.location.origin}/certificate/verify/${ID}` }));
  });

  it("ignores a closed share sheet", async () => {
    Object.defineProperty(navigator, "share", { value: vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")), configurable: true });
    const { ShareCertificateButton } = await import("../src/components/share-certificate-button");
    render(<ShareCertificateButton path={`/certificate/verify/${ID}`} courseName="Python Foundations" />);
    await act(async () => { screen.getByTestId("button-share-certificate").click(); });
    expect(screen.getByTestId("button-share-certificate")).toBeTruthy();
  });
});

vi.mock("server-only", () => ({}));
const verifyCertificate = vi.fn();
vi.mock("@/db/queries/certificates", () => ({
  verifyCertificate: (id: string) => verifyCertificate(id),
  issueCertificate: async () => ({ id: ID, revoked: 0, issued_at: Date.UTC(2026, 11, 10), recipient_name: "Ada" }),
}));

describe("verification page preview (WI-24)", () => {
  beforeEach(() => verifyCertificate.mockReset());

  it("describes a valid certificate with only what the page shows", async () => {
    verifyCertificate.mockResolvedValue({ valid: true, courseName: "Python Foundations", recipientName: "Ada Lovelace", issuedAt: Date.UTC(2026, 11, 10), revoked: false });
    const { generateMetadata } = await import("@/app/certificate/verify/[id]/page");
    const metadata = await generateMetadata({ params: Promise.resolve({ id: ID }) });
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.openGraph).toMatchObject({ title: "Python Foundations certificate", description: "Ada Lovelace completed Python Foundations on PyLabs. Issued 2026-12-10." });
    expect(String((metadata.openGraph as { url: string }).url)).toMatch(new RegExp(`/certificate/verify/${ID}$`));
    expect(metadata.twitter).toMatchObject({ card: "summary", title: "Python Foundations certificate" });
  });

  it("gives a revoked or unknown certificate no preview text", async () => {
    const { generateMetadata } = await import("@/app/certificate/verify/[id]/page");
    for (const result of [{ valid: false, courseName: "Python Foundations", recipientName: "Ada", issuedAt: 0, revoked: true }, { valid: false }]) {
      verifyCertificate.mockResolvedValue(result);
      const metadata = await generateMetadata({ params: Promise.resolve({ id: ID }) });
      expect(metadata.openGraph).toBeUndefined();
      expect(metadata.description).toBeUndefined();
      expect(JSON.stringify(metadata)).not.toContain("Ada");
    }
  });
});

function elements(node: ReactNode, out: ReactElement<Record<string, unknown>>[] = []) {
  if (Array.isArray(node)) node.forEach((child) => elements(child, out));
  else if (node && typeof node === "object" && "props" in node) {
    const element = node as ReactElement<Record<string, unknown>>;
    out.push(element);
    Object.values(element.props).forEach((value) => elements(value as ReactNode, out));
  }
  return out;
}

vi.mock("@/lib/session", () => ({ currentUser: async () => ({ id: 1, createdAt: 0 }), signInPath: async () => "/signin" }));
vi.mock("@/db/queries/analytics", async () => {
  const { courseModules } = await import("@/content");
  return {
    progressSnapshot: async () => {
      const lessons = Object.fromEntries(courseModules("python-foundations-v1").flatMap((unit) => unit.lessons).map((lesson) => [lesson.id, { completed: true }]));
      return { lessons, quizzes: { "final:python-foundations-v1": { best: 9, total: 10 } } };
    },
  };
});

describe("certificate page Add to LinkedIn", () => {
  it("links to LinkedIn's form with the verify address, in a new tab, with no referrer", async () => {
    const { courseSlug } = await import("@/lib/course-url");
    const { default: CertificatePage } = await import("@/app/certificates/[course]/page");
    const tree = await CertificatePage({ params: Promise.resolve({ course: courseSlug("python-foundations-v1") }) });
    const link = elements(tree).find((element) => element.props["data-testid"] === "link-add-to-linkedin");
    expect(link).toBeTruthy();
    const href = String(link!.props.href);
    expect(href.startsWith(`${LINKEDIN_ADD_PROFILE}?`)).toBe(true);
    expect(new URL(href).searchParams.get("certUrl")).toMatch(new RegExp(`^https://[^/]+/certificate/verify/${ID}$`));
    expect(new URL(href).searchParams.get("certId")).toBe(ID);
    expect(link!.props.target).toBe("_blank");
    expect(link!.props.rel).toBe("noopener noreferrer");
  });
});
