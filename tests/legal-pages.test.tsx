/**
 * R6 legal pages (Run it): `/privacy` and `/terms` rendered to static markup.
 * Proves the hero, the in-page contents and that every listed section exists
 * with its heading, not browser behaviour.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PrivacyPolicyPage from "../src/app/privacy/page";
import TermsPage from "../src/app/terms/page";

const pages = [
  { name: "/privacy", Page: PrivacyPolicyPage, title: "Privacy Policy", heroId: "privacy-title", updated: "November 28, 2026", sections: 8 },
  { name: "/terms", Page: TermsPage, title: "Terms and Conditions", heroId: "terms-title", updated: "November 28, 2026", sections: 9 },
];

describe.each(pages)("$name (R6)", ({ Page, title, heroId, updated, sections }) => {
  const html = renderToStaticMarkup(<Page />);

  it("leads with one h1 in the Run it hero and the last updated date", () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`id="${heroId}"`);
    expect(html).toContain(`aria-labelledby="${heroId}"`);
    expect(html).toContain(title);
    expect(html).toContain(`Last updated: ${updated}.`);
  });

  it("links every section from the contents window to a heading that exists", () => {
    expect(html).toContain("on this page");
    expect(html).toContain(`aria-label="${title} sections"`);
    const links = [...html.matchAll(/href="#([a-z-]+)"/g)].map((match) => match[1]);
    expect(links).toHaveLength(sections);
    for (const id of links) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`aria-labelledby="${id}-title"`);
      expect(html).toContain(`id="${id}-title"`);
    }
    expect(html).toContain("Section 01");
    expect(html).toContain(`Section ${String(sections).padStart(2, "0")}`);
  });

  it("keeps the support channel and drops the kit header's prompt and cursor", () => {
    expect(html).toContain("WhatsApp Support");
    expect(html).not.toContain("terminal-cursor");
    expect(html).not.toContain("gradient-heading");
    expect(html).not.toContain("bg-gradient-to-b");
  });
});

describe("/privacy policy copy (R6)", () => {
  const html = renderToStaticMarkup(<PrivacyPolicyPage />);

  it("keeps the XP and season retention cards from X6", () => {
    expect(html).toContain("Season Final Standings");
    expect(html).toContain("Leaderboard Visibility");
    expect(html).toContain("never your name");
  });

  it("marks cookie flags as code", () => {
    expect(html).toContain("<code");
    expect(html).toContain("SameSite=Lax");
  });
});
