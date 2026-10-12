import { Suspense } from "react";
import { Reports } from "@/features/monitoring/Reports";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <Reports />
    </Suspense>
  );
}
