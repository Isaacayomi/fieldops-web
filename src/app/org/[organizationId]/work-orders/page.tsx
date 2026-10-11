import { Suspense } from "react";
import { WorkList } from "@/features/work-orders/WorkList";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <WorkList />
    </Suspense>
  );
}
