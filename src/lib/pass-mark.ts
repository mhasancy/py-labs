/** The share of a final exam that passes it. Apart from the schemas, so the quiz page does not load them. */
export const FINAL_PASS_RATIO = 0.8;

/** Whether a best score reaches the pass mark; a green badge means a pass. */
export const passesMark = (score: { best: number; total: number }) =>
  score.total > 0 && score.best / score.total >= FINAL_PASS_RATIO;
