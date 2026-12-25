import { useTitle } from "../hooks/useTitle.ts";
import { Facts } from "./Facts.tsx";
import { Hero } from "./Hero.tsx";
import { LandingNav } from "./LandingNav.tsx";

export function Landing() {
  useTitle();
  return (
    <div data-surface>
      <LandingNav />
      <main>
        <Hero />
        <Facts />
      </main>
    </div>
  );
}
