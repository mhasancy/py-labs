/**
 * Shape checks for `enriched_content.activities`: the hands-on blocks a
 * lesson shows before its reading notes (robot game, turtle drawing, guess
 * cards and so on). `pnpm content` fails on a bad shape. Program outputs
 * (anatomy line, code tour) are run on CPython by `pnpm validate:lessons`.
 *
 * Guess cards carry their answers in public: they are unscored practice. So
 * a guess may not reuse the code or wording of a scored lesson-quiz question,
 * or the card would hand out a scored key.
 */

export const ACTIVITY_TYPES = ["cards", "anatomy", "playground", "robot", "tour", "turtle", "compare", "guess", "myths", "diagram"];
/** Icon names an activity may use (rendered from lucide-react; no sparkle glyphs). */
export const ACTIVITY_ICONS = [
  "book", "brain", "bug", "cpu", "gamepad", "globe", "heart", "repeat", "rocket", "terminal", "zap", "star", "lightbulb", "music", "palette",
];
const TURTLE_MOVES = ["forward", "circle", "square"];
const DIAGRAM_SHAPES = ["box", "decision", "pill", "value"];
/** Grid limits so a diagram stays readable at 390px wide. */
export const DIAGRAM_LIMITS = { cols: 3, rows: 8, boxes: 12, label: 18, arrowLabel: 14, steps: 8 };
const PART_KINDS = ["builtin", "keyword", "string", "number", "operator", "punctuation", "name", "comment"];

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const squash = (text) => String(text).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const inRange = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

/**
 * @param activities the authored list, or undefined
 * @param lessonId for messages
 * @param scoredTexts normalized text (prompt plus code) of every scored quiz question
 * @returns the list, unchanged, or null when absent
 */
export function checkedActivities(activities, lessonId, scoredTexts = new Set()) {
  if (activities === undefined || activities === null) return null;
  const fail = (message) => {
    throw new Error(`[content] ${lessonId} activities: ${message}`);
  };
  if (!Array.isArray(activities) || !activities.length) fail("must be a non-empty array");
  const ids = new Set();
  const scored = [...scoredTexts];

  for (const [index, activity] of activities.entries()) {
    const where = `#${index + 1} (${activity?.type})`;
    const need = (ok, message) => ok || fail(`${where} ${message}`);
    need(ACTIVITY_TYPES.includes(activity?.type), `type must be one of ${ACTIVITY_TYPES.join(", ")}`);
    need(/^[a-z][a-z0-9-]*$/.test(activity.id ?? ""), "needs a kebab-case id");
    need(!ids.has(activity.id), `repeats id ${activity.id}`);
    ids.add(activity.id);
    need(isText(activity.nav) && activity.nav.length <= 16, "needs a nav label of at most 16 characters");
    need(isText(activity.title), "needs a title");
    const icon = (value) => value === undefined || ACTIVITY_ICONS.includes(value);

    switch (activity.type) {
      case "cards":
        need(Array.isArray(activity.cards) && activity.cards.length >= 1 && activity.cards.length <= 8, "needs 1 to 8 cards");
        if (activity.more !== undefined) {
          need(isText(activity.more.title) && Array.isArray(activity.more.cards) && activity.more.cards.length >= 1 && activity.more.cards.length <= 8, "more needs a title and 1 to 8 cards");
          need(activity.more.intro === undefined || isText(activity.more.intro), "more intro must be text");
        }
        for (const card of [...activity.cards, ...(activity.more?.cards ?? [])]) {
          need(isText(card.title) && isText(card.body), "card needs a title and a body");
          need(icon(card.icon), `card icon ${card.icon} is not in ${ACTIVITY_ICONS.join(", ")}`);
        }
        break;
      case "anatomy": {
        need(isText(activity.code) && Array.isArray(activity.parts) && activity.parts.length > 0, "needs code and parts");
        need(activity.parts.map((part) => part.text).join("") === activity.code, "parts do not join to its code");
        for (const part of activity.parts) {
          need(typeof part.text === "string" && part.text.length > 0, "has a part without text");
          if (part.label !== undefined) need(isText(part.label) && isText(part.note), `part "${part.text}" needs a label and a note`);
          need(part.kind === undefined || PART_KINDS.includes(part.kind), `part kind ${part.kind} is unknown`);
        }
        need(activity.parts.some((part) => part.label), "has no labelled part");
        break;
      }
      case "playground":
        need(Array.isArray(activity.presets) && activity.presets.length >= 1 && activity.presets.length <= 6, "needs 1 to 6 presets");
        for (const preset of activity.presets) {
          need(isText(preset.label) && isText(preset.about) && isText(preset.code) && isText(preset.task), "preset needs label, about, code and task");
          need(icon(preset.icon), `preset icon ${preset.icon} is unknown`);
          need(preset.expect === undefined || isText(preset.expect), "preset expect must be text");
          need(preset.fixed === undefined || isText(preset.fixed), "preset fixed must be code");
        }
        break;
      case "robot": {
        const size = activity.size ?? 5;
        need(inRange(size, 3, 7), "size must be 3 to 7");
        need(activity.maxSteps === undefined || inRange(activity.maxSteps, 4, 20), "maxSteps must be 4 to 20");
        need(Array.isArray(activity.levels) && activity.levels.length >= 1 && activity.levels.length <= 5, "needs 1 to 5 levels");
        const square = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every((value) => inRange(value, 0, size - 1));
        for (const level of activity.levels) {
          need(isText(level.title) && isText(level.hint), "level needs a title and a hint");
          need(square(level.goal) && !(level.goal[0] === 0 && level.goal[1] === 0), "level goal must be a square other than the start");
          for (const wall of level.walls ?? []) {
            need(square(wall), "wall must be a square on the board");
            need(!(wall[0] === 0 && wall[1] === 0) && !(wall[0] === level.goal[0] && wall[1] === level.goal[1]), "a wall cannot sit on the start or the goal");
          }
        }
        break;
      }
      case "tour": {
        need(isText(activity.code) && Array.isArray(activity.steps) && activity.steps.length > 0, "needs code and steps");
        const lines = activity.code.split("\n").length;
        activity.steps.forEach((step, at) => {
          need(inRange(step.line, 1, lines), `step ${at + 1} names line ${step.line}, code has ${lines}`);
          need(isText(step.note), `step ${at + 1} needs a note`);
          need(
            step.vars === undefined || (typeof step.vars === "object" && Object.values(step.vars).every((value) => typeof value === "string")),
            `step ${at + 1} vars must map names to Python reprs (strings)`,
          );
        });
        break;
      }
      case "turtle":
        need(Array.isArray(activity.shapes) && activity.shapes.length >= 1 && activity.shapes.length <= 6, "needs 1 to 6 shapes");
        for (const shape of activity.shapes) {
          need(isText(shape.label) && TURTLE_MOVES.includes(shape.move), `shape needs a label and a move (${TURTLE_MOVES.join(", ")})`);
          need(inRange(shape.repeat, 1, 36) && inRange(shape.size, 10, 160) && inRange(shape.turn, 0, 180), "shape repeat 1 to 36, size 10 to 160, turn 0 to 180");
        }
        for (const challenge of activity.challenges ?? []) {
          need(isText(challenge.text) && TURTLE_MOVES.includes(challenge.move), "challenge needs text and a move");
          need(inRange(challenge.repeat, 1, 36) && inRange(challenge.turn, 0, 180), "challenge repeat 1 to 36, turn 0 to 180");
        }
        break;
      case "compare":
        need(isText(activity.python) && isText(activity.pythonNote), "needs python code and pythonNote");
        need(Array.isArray(activity.tabs) && activity.tabs.length >= 1 && activity.tabs.length <= 4, "needs 1 to 4 tabs");
        for (const tab of activity.tabs) need(isText(tab.name) && isText(tab.badge) && isText(tab.code) && isText(tab.note), "tab needs name, badge, code and note");
        break;
      case "guess":
        need(Array.isArray(activity.questions) && activity.questions.length >= 1 && activity.questions.length <= 8, "needs 1 to 8 questions");
        for (const question of activity.questions) {
          need(isText(question.q) && isText(question.explain), "question needs q and explain");
          need(Array.isArray(question.options) && question.options.length >= 2 && question.options.length <= 4, "question needs 2 to 4 options");
          need(new Set(question.options).size === question.options.length, `"${question.q}" repeats an option`);
          need(inRange(question.answer, 0, question.options.length - 1), `"${question.q}" answer is not an option index`);
          const code = question.code ? squash(question.code) : "";
          const reused = scored.find((text) => (code.length >= 6 && text.includes(code)) || text === squash(question.q));
          need(!reused, `"${question.q}" reuses a scored quiz question (${reused}); guess cards show their answers`);
        }
        break;
      case "myths":
        need(Array.isArray(activity.myths) && activity.myths.length >= 1 && activity.myths.length <= 6, "needs 1 to 6 myths");
        for (const myth of activity.myths) need(isText(myth.myth) && isText(myth.truth), "myth needs myth and truth");
        break;
      case "diagram": {
        const L = DIAGRAM_LIMITS;
        need(isText(activity.alt) && activity.alt.trim().length >= 40, "needs an alt text of at least 40 characters");
        need(Array.isArray(activity.boxes) && activity.boxes.length >= 2 && activity.boxes.length <= L.boxes, `needs 2 to ${L.boxes} boxes`);
        const boxIds = new Set();
        const cells = new Set();
        for (const box of activity.boxes) {
          need(/^[a-z][a-z0-9-]*$/.test(box?.id ?? "") && !boxIds.has(box.id), `box id ${box?.id} must be kebab-case and unique`);
          boxIds.add(box.id);
          need(isText(box.label) && box.label.length <= L.label, `box ${box.id} needs a label of at most ${L.label} characters`);
          need(inRange(box.col, 0, L.cols - 1) && inRange(box.row, 0, L.rows - 1), `box ${box.id} must sit in columns 0 to ${L.cols - 1} and rows 0 to ${L.rows - 1}`);
          need(!cells.has(`${box.col},${box.row}`), `box ${box.id} shares a cell with another box`);
          cells.add(`${box.col},${box.row}`);
          need(box.shape === undefined || DIAGRAM_SHAPES.includes(box.shape), `box ${box.id} shape must be one of ${DIAGRAM_SHAPES.join(", ")}`);
          need(box.code === undefined || typeof box.code === "boolean", `box ${box.id} code must be true or false`);
        }
        need(Array.isArray(activity.arrows) && activity.arrows.length >= 1, "needs at least 1 arrow");
        const arrowIds = new Set();
        for (const arrow of activity.arrows) {
          need(boxIds.has(arrow?.from) && boxIds.has(arrow?.to) && arrow.from !== arrow.to, `arrow ${arrow?.from}>${arrow?.to} must join two different boxes`);
          need(!arrowIds.has(`${arrow.from}>${arrow.to}`), `arrow ${arrow.from}>${arrow.to} is repeated`);
          arrowIds.add(`${arrow.from}>${arrow.to}`);
          need(arrow.label === undefined || (isText(arrow.label) && arrow.label.length <= L.arrowLabel), `arrow ${arrow.from}>${arrow.to} label is at most ${L.arrowLabel} characters`);
          need(arrow.side === undefined || arrow.side === "left" || arrow.side === "right", `arrow ${arrow.from}>${arrow.to} side must be left or right`);
        }
        need(Array.isArray(activity.steps) && activity.steps.length >= 1 && activity.steps.length <= L.steps, `needs 1 to ${L.steps} steps`);
        activity.steps.forEach((step, at) => {
          need(isText(step?.note), `step ${at + 1} needs a note`);
          need(Array.isArray(step.focus) && step.focus.length >= 1, `step ${at + 1} needs at least one box or arrow in focus`);
          for (const name of step.focus) need(boxIds.has(name) || arrowIds.has(name), `step ${at + 1} focus ${name} is not a box or an arrow ("from>to")`);
        });
        break;
      }
    }
  }
  return activities;
}
