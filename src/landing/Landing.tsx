import { Link } from "react-router-dom";
import { Nav } from "../components/Nav.tsx";
import { useTitle } from "../hooks/useTitle.ts";
import { Facts } from "./Facts.tsx";
import { Hero } from "./Hero.tsx";

export function Landing() {
  useTitle();
  return (
    <div data-surface>
      <Nav end={<Link to="/demo">Try a test account</Link>} />
      <Hero />
      <Facts />
    </div>
  );
}
