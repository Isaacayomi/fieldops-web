import { Suspense } from "react";
import { Overview } from "@/features/monitoring/Overview";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <Overview />
    </Suspense>
  );
}
