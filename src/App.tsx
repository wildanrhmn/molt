import { useLayoutEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Landing } from "./landing/Landing.tsx";
import { Demo } from "./pages/Demo.tsx";
import { Home } from "./pages/Home.tsx";
import { Scan } from "./pages/Scan.tsx";
import { Wallets } from "./pages/Wallets.tsx";

function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/scan" element={<Home />} />
        <Route path="/scan/:address" element={<Scan />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="/wallets" element={<Wallets />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
