import { useEffect, useState } from "react";

/** `scrolled` once the page moves; `hidden` while reading down, cleared as soon as the reader scrolls up. */
export function useNavScroll() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = scrollY;
    const on = () => {
      const y = scrollY;
      setScrolled(y > 8);
      if (y < 120) setHidden(false);
      else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      // Small moves don't count, so a trackpad's jitter can't make it flicker.
      if (Math.abs(y - last) > 6) last = y;
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  return { scrolled, hidden, show: () => setHidden(false) };
}
