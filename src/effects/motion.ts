import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText, ScrollTrigger);

export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export { gsap, SplitText, ScrollTrigger };
