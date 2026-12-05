import type { ReactNode } from "react";
import { MobileTabBar } from "./mobile-tab-bar";
import { TopNav } from "./top-nav";

export function AppShell({ children }: { workspaceName: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <div className="print:hidden">
        <TopNav />
      </div>
      <main className="mx-auto w-full max-w-[1800px] px-4 pb-28 pt-2 md:px-8 md:pb-8 print:max-w-none print:p-0">{children}</main>
      <div className="print:hidden">
        <MobileTabBar />
      </div>
    </div>
  );
}
