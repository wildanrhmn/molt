import { useTitle } from "../hooks/useTitle.ts";
import { Answers } from "./Answers.tsx";
import { Closing } from "./Closing.tsx";
import { Facts } from "./Facts.tsx";
import { Footer } from "./Footer.tsx";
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
        <Answers />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
