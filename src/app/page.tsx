"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import LandingPageContent from "../components/LandingPageContent";

// The dispatcher console is only needed for ?view=dashboard|console, so keep
// it out of the landing page bundle entirely.
const DispatchDashboard = dynamic(
  () => import("../components/DispatcherDashboard"),
  { ssr: false },
);

function PageRouter() {
  const searchParams = useSearchParams();
  const isDashboard =
    searchParams.get("view") === "dashboard" ||
    searchParams.get("view") === "console";

  if (isDashboard) {
    return <DispatchDashboard />;
  }

  return <LandingPageContent />;
}

export default function HomePage() {
  // Render the landing page as the fallback so it is present in the initial
  // HTML (previously fallback={null} left the page blank until JS loaded,
  // which dominated FCP/LCP). Dashboard visitors swap in after mount.
  return (
    <Suspense fallback={<LandingPageContent />}>
      <PageRouter />
    </Suspense>
  );
}
