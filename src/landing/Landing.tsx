import { useTitle } from "../hooks/useTitle.ts";
import { Facts } from "./Facts.tsx";
import { Hero } from "./Hero.tsx";
import { HowItWorks } from "./HowItWorks.tsx";
import { LandingNav } from "./LandingNav.tsx";
import { Numbers } from "./Numbers.tsx";
import { Wallets } from "./Wallets.tsx";

export function Landing() {
  useTitle();
  return (
    <div data-surface>
      <LandingNav />
      <main>
        <Hero />
        <Facts />
        <Numbers />
        <HowItWorks />
        <Wallets />
      </main>
    </div>
  );
}
