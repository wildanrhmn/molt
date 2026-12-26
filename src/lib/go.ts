import { flushSync } from "react-dom";
import type { NavigateFunction, To } from "react-router-dom";
import { reduceMotion } from "../effects/motion.ts";

/** Navigate inside a view transition, so elements that appear on both pages glide between them. */
export function go(navigate: NavigateFunction, to: To) {
  if (!document.startViewTransition || reduceMotion()) return navigate(to);
  document.startViewTransition(() => flushSync(() => navigate(to)));
}
