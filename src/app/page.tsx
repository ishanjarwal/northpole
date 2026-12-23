import { Suspense } from "react";
import { MemberPortal } from "@/components/MemberPortal";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[#071a12] text-amber-100 text-sm">
          Loading Christmas Workshop...
        </div>
      }
    >
      <MemberPortal />
    </Suspense>
  );
}
