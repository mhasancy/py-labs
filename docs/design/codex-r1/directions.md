# Codex R1: three independent directions

Open [the gallery](index.html). The [existing agent gallery](../mockups/index.html), research, screenshots and recorded Terminal Native selection are preserved. This set is an additional comparison, not a replacement or a new owner decision.

| Direction | Main idea | Home | Lab | Tradeoff |
|---|---|---|---|---|
| Studio | A focused learning workspace | Next action and a compact course sequence | Task navigation beside a stable work area | Efficient for returning learners; needs friendly guidance for first-time coders |
| Atlas | A visible route through Python | Numbered progression with explicit prerequisites | Task roadmap and a structured brief | Strong orientation; long routes must collapse well on phones |
| Workshop | Useful projects as the invitation | Lead with something concrete to build | Brief, code and sample outcome form a workbench | Motivating outcomes; avoid implying beginners can skip prerequisites |

Each direction has original Home and lesson Lab pages, both themes, a signed-in preview, guest practice lock, task controls and sample feedback. Proposals use the existing semantic palette and typography. No external fonts, components or animation libraries are loaded. Static sample output does not evaluate code, award XP or establish mastery. Draft and theme state are local to the preview.

## Review route

1. Compare each Home at desktop and 360px width. Find the first course without reading every card.
2. Switch to the signed-in sample. Find the next mission and its course context.
3. Open the Lab. Inspect guest lock, then explicitly enable the signed-in preview.
4. Select a task, reveal a hint and inspect sample feedback. Verify that the code and output surfaces remain stable.
5. Switch light/dark themes and use keyboard navigation. Sample progress is illustrative.

## Motion proposal, after selection

Studio: short press feedback and a result state change. Atlas: a quiet course-path reveal, with the entire route visible without animation. Workshop: a result acknowledgement beside the output. Existing effects are the starting point; no editor movement, scroll hijacking, hover-only facts or required decorative animation. Reduced motion must display the final state immediately. Touch receives the same content with no pointer effects.

The R2 implementation should define shared motion tokens only after a direction is selected. Motion and GSAP remain candidates, not installed dependencies. The 45 KB gzip Home animation budget and production Lighthouse baseline remain future implementation gates, not claims about these prototypes.

## Handoff

Choose a direction or identify elements to combine. R2 owns shared interaction foundations. R3/R4 production page work still depends on the course plan's renderer/content consolidation. Map mock state to primary-authorized server data and preserve isolated Python execution; never carry the demo sign-in switch or sample result logic into production.

Executed checks and limitations: [Codex R1 evidence](../../TESTING_EVIDENCE.md#addendum-2026-11-07-codex-r1-comparison).
