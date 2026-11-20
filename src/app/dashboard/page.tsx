"use client";

import { Suspense } from "react";
import DispatchDashboard from "../../components/DispatcherDashboard";

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DispatchDashboard />
    </Suspense>
  );
}
