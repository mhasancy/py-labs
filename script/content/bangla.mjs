/**
 * Optional Bangla notes on a lesson (WI-8): `why_this_matters_bn` and
 * `key_takeaways_bn` in `enriched_content`, with `bn_checked` saying whether
 * the owner has checked them. A note the owner has not checked is a draft:
 * the build leaves it out unless BANGLA_DRAFTS=true (a staging build), and
 * then the page labels it as a draft.
 *
 * Text rules: Bangla script only, so no Latin letters outside backtick code
 * spans; no em dash and no emoji.
 */

// Built from code points so this file never holds the character it bans.
const EM_DASH = String.fromCodePoint(0x2014);
const BENGALI = /[ঀ-৿]/u;
const LATIN = /[A-Za-z]/;
const EMOJI = /\p{Extended_Pictographic}/u;
export const BANGLA_KEYS = ["why_this_matters_bn", "key_takeaways_bn", "bn_checked"];
const MAX_TAKEAWAYS = 8;

/** Why a Bangla text breaks the rules, or null when it is fine. */
export function banglaTextProblem(text) {
  if (typeof text !== "string" || !text.trim()) return "is empty";
  if (text.includes(EM_DASH)) return "has an em dash";
  if (EMOJI.test(text)) return "has an emoji";
  const prose = text.replace(/`[^`]+`/g, " ");
  if (LATIN.test(prose)) return "has Latin letters outside `code`";
  if (!BENGALI.test(prose)) return "has no Bangla text";
  return null;
}

/**
 * @param source the lesson's `enriched_content` (or root) object
 * @param lessonId for error messages
 * @param includeDrafts true to keep notes the owner has not checked
 * @returns `{ draft, why_this_matters?, key_takeaways? }`, or null when the
 *   lesson has no Bangla notes to show
 */
export function checkedBangla(source, lessonId, includeDrafts) {
  const why = source.why_this_matters_bn;
  const takeaways = source.key_takeaways_bn;
  const checked = source.bn_checked;
  if (why === undefined && takeaways === undefined) {
    if (checked !== undefined) throw new Error(`${lessonId}: bn_checked is set but the lesson has no Bangla notes`);
    return null;
  }
  if (typeof checked !== "boolean") throw new Error(`${lessonId}: Bangla notes need bn_checked (true or false)`);
  const fail = (field, problem) => {
    throw new Error(`${lessonId}: ${field} ${problem}`);
  };
  if (why !== undefined) {
    const problem = banglaTextProblem(why);
    if (problem) fail("why_this_matters_bn", problem);
  }
  if (takeaways !== undefined) {
    if (!Array.isArray(takeaways) || takeaways.length === 0 || takeaways.length > MAX_TAKEAWAYS) {
      fail("key_takeaways_bn", `must be a list of 1 to ${MAX_TAKEAWAYS} lines`);
    }
    takeaways.forEach((line, index) => {
      const problem = banglaTextProblem(line);
      if (problem) fail(`key_takeaways_bn.${index}`, problem);
    });
  }
  if (!checked && !includeDrafts) return null;
  return {
    draft: !checked,
    ...(why !== undefined ? { why_this_matters: why } : {}),
    ...(takeaways !== undefined ? { key_takeaways: takeaways } : {}),
  };
}
