import { Suspense } from "react";
import { AttentionQueue } from "@/features/monitoring/AttentionQueue";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <AttentionQueue />
    </Suspense>
  );
}
