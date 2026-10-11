import { Suspense } from "react";
import { DispatchBoard } from "@/features/dispatch/DispatchBoard";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <DispatchBoard />
    </Suspense>
  );
}
