// Motion's DOM animation features, split into their own chunk and loaded by
// MotionProvider after hydration, so first paint carries only the `m` shell.
import { domAnimation } from "motion/react";

export default domAnimation;
