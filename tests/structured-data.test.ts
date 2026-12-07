import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { FAQ_ITEMS } from "../src/lib/faq";

const crumbs = readFileSync(
  new URL("../src/components/crumbs.tsx", import.meta.url),
  "utf8",
);
const docsPage = readFileSync(
  new URL("../src/app/guide/page.tsx", import.meta.url),
  "utf8",
);
const docsClient = readFileSync(
  new URL("../src/components/guide-client.tsx", import.meta.url),
  "utf8",
);

describe("breadcrumb structured data", () => {
  it("mirrors the visible trail as BreadcrumbList JSON-LD", () => {
    expect(crumbs).toContain("BreadcrumbList");
    expect(crumbs).toContain("ListItem");
    expect(crumbs).toContain("canonicalUrl");
    expect(crumbs).toContain('type="application/ld+json"');
    // The current page crumb carries no href and stays name-only.
    expect(crumbs).toContain("item.href ? { item: canonicalUrl(item.href) } : {}");
  });
});

describe("FAQ structured data", () => {
  it("single-sources questions and answers", () => {
    expect(FAQ_ITEMS.length).toBeGreaterThanOrEqual(7);
    for (const faq of FAQ_ITEMS) {
      expect(faq.q.length).toBeGreaterThan(10);
      expect(faq.a.length).toBeGreaterThan(20);
    }
  });
  it("renders the same entries visibly and for crawlers without drift", () => {
    // The page hands the shared list to the client; no forked inline copy survives.
    expect(docsClient).toContain("faq.map(");
    expect(docsClient).not.toContain("Is PyLabs completely free?");
    expect(docsPage).toContain("FAQPage");
    expect(docsPage).toContain("faq={FAQ_ITEMS}");
    expect(docsPage).toContain('type="application/ld+json"');
  });
});
