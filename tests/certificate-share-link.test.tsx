import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyCertificate = vi.fn();
vi.mock("@/db/queries/certificates", () => ({ verifyCertificate: (id: string) => verifyCertificate(id) }));

const ID = "12345678-1234-4234-8234-123456789abc";

// Every element under a server component's returned tree, props included.
function elements(node: ReactNode, out: ReactElement<Record<string, unknown>>[] = []) {
  if (Array.isArray(node)) node.forEach((child) => elements(child, out));
  else if (node && typeof node === "object" && "props" in node) {
    const element = node as ReactElement<Record<string, unknown>>;
    out.push(element);
    Object.values(element.props).forEach((value) => elements(value as ReactNode, out));
  }
  return out;
}

const copyButtons = async () => {
  const { default: VerifyPage } = await import("@/app/certificate/verify/[id]/page");
  const { CopyCertificateLinkButton } = await import("@/components/copy-certificate-link-button");
  const tree = await VerifyPage({ params: Promise.resolve({ id: ID }) });
  return elements(tree).filter((element) => element.type === CopyCertificateLinkButton);
};

describe("certificate verification page share link", () => {
  beforeEach(() => verifyCertificate.mockReset());

  it("offers the verification link for a valid certificate", async () => {
    verifyCertificate.mockResolvedValue({ valid: true, courseName: "Python Foundations", recipientName: "Ada", issuedAt: 0, revoked: false });
    const buttons = await copyButtons();
    expect(buttons).toHaveLength(1);
    expect(buttons[0].props.path).toBe(`/certificate/verify/${ID}`);
  });

  it("offers no link for a revoked or unknown certificate", async () => {
    verifyCertificate.mockResolvedValue({ valid: false, courseName: "Python Foundations", recipientName: "Ada", issuedAt: 0, revoked: true });
    expect(await copyButtons()).toHaveLength(0);
    verifyCertificate.mockResolvedValue({ valid: false });
    expect(await copyButtons()).toHaveLength(0);
  });
});
