export type TierTone = "beginner" | "intermediate" | "advanced";

export type TierBadgeInfo = {
  label: string;
  tone: TierTone;
  className: string;
};

/**
 * Parses lesson headings and section titles that contain difficulty markers
 * (like 🟢 Simple Script, 🟡 Scaled Service, 🔴 Level 3, etc.)
 * and converts them into beginner-friendly, clean UI badge metadata.
 */
export function parseTierHeading(raw: string): {
  tier: TierBadgeInfo | null;
  cleanTitle: string;
} {
  if (!raw) return { tier: null, cleanTitle: "" };

  // 1. Beginner / Level 1 / Simple Script / Foundation
  if (/^[🟢\u{1F7E2}]|\b(Simple Script|Level 1|Beginner Pitfall|Foundation)\b/iu.test(raw)) {
    let label = "Beginner";
    if (/Simple Script/i.test(raw)) label = "Simple Script · Beginner";
    else if (/Level 1/i.test(raw)) label = "Level 1 · Beginner";
    else if (/Beginner Pitfall/i.test(raw)) label = "Beginner Trap";
    else if (/Foundation/i.test(raw)) label = "Foundation · Beginner";

    const cleanTitle = raw
      .replace(/^[🟢🟡🔴\u{1F7E2}\u{1F7E1}\u{1F534}]\s*/u, "")
      .replace(/^(Simple Script|Level 1\s*\([^)]+\)|Level 1|Beginner Pitfall|Foundation):\s*/i, "")
      .trim();

    return {
      tier: {
        label,
        tone: "beginner",
        className:
          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25",
      },
      cleanTitle,
    };
  }

  // 2. Intermediate / Level 2 / Scaled Service / Core Mechanics / Building Up
  if (/^[🟡\u{1F7E1}]|\b(Scaled Service|Level 2|Intermediate Pitfall|Building Up|Core Mechanics)\b/iu.test(raw)) {
    let label = "Intermediate";
    if (/Scaled Service/i.test(raw)) label = "Scaled Service · Intermediate";
    else if (/Level 2/i.test(raw)) label = "Level 2 · Intermediate";
    else if (/Intermediate Pitfall/i.test(raw)) label = "Intermediate Trap";
    else if (/Building Up/i.test(raw)) label = "Building Up · Intermediate";
    else if (/Core Mechanics/i.test(raw)) label = "Core Mechanics · Intermediate";

    const cleanTitle = raw
      .replace(/^[🟢🟡🔴\u{1F7E2}\u{1F7E1}\u{1F534}]\s*/u, "")
      .replace(
        /^(Scaled Service|Level 2\s*\([^)]+\)|Level 2|Intermediate Pitfall|Building Up|Core Mechanics):\s*/i,
        "",
      )
      .trim();

    return {
      tier: {
        label,
        tone: "intermediate",
        className:
          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25",
      },
      cleanTitle,
    };
  }

  // 3. Advanced / Level 3 / Enterprise Production / Mastery / Under the Hood
  if (/^[🔴\u{1F534}]|\b(Enterprise Production|Level 3|Advanced Pitfall|Mastery|Peeking Under the Hood|Under the Hood)\b/iu.test(raw)) {
    let label = "Advanced";
    if (/Enterprise Production/i.test(raw)) label = "Enterprise · Advanced";
    else if (/Peeking Under the Hood/i.test(raw)) label = "Peeking Under the Hood · Advanced";
    else if (/Level 3/i.test(raw)) label = "Level 3 · Advanced";
    else if (/Advanced Pitfall/i.test(raw)) label = "Advanced Trap";
    else if (/Mastery/i.test(raw)) label = "Mastery · Advanced";
    else if (/Under the Hood/i.test(raw)) label = "Under the Hood · Advanced";

    const cleanTitle = raw
      .replace(/^[🟢🟡🔴\u{1F7E2}\u{1F7E1}\u{1F534}]\s*/u, "")
      .replace(
        /^(Level 3\s*\([^)]+\):\s*Peeking Under the Hood:\s*|Peeking Under the Hood:\s*|Enterprise Production:\s*|Level 3\s*\([^)]+\):\s*|Level 3:\s*|Advanced Pitfall:\s*|Mastery:\s*|Under the Hood:\s*)/i,
        "",
      )
      .trim();

    return {
      tier: {
        label,
        tone: "advanced",
        className:
          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30",
      },
      cleanTitle,
    };
  }

  // Default: strip any stray emoji dot if present
  const cleanTitle = raw.replace(/^[🟢🟡🔴\u{1F7E2}\u{1F7E1}\u{1F534}]\s*/u, "").trim();
  return { tier: null, cleanTitle };
}

/**
 * Strips raw emoji dots (🟢, 🟡, 🔴) from captions or code labels.
 */
export function stripEmojiDots(text: string): string {
  if (!text) return "";
  return text
    .replace(/[🟢🟡🔴\u{1F7E2}\u{1F7E1}\u{1F534}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
