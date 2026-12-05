import type { Metadata } from "next";
import { Suspense } from "react";
import { MyDaySkeleton, MyDayView } from "@/components/home/my-day-view";

export const metadata: Metadata = { title: "My Day" };

export default function HomePage() {
  return (
    <Suspense fallback={<MyDaySkeleton />}>
      <MyDayView />
    </Suspense>
  );
}
