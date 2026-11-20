"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import HeroSection from "../components/HeroSection";
import DispatchDashboard from "../components/DispatcherDashboard";

function PageRouter() {
  const searchParams = useSearchParams();
  const isDashboard =
    searchParams.get("view") === "dashboard" ||
    searchParams.get("view") === "console";

  if (isDashboard) {
    return <DispatchDashboard />;
  }

  return <HeroSection />;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <PageRouter />
    </Suspense>
  );
}
