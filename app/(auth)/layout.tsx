import type { ReactNode } from "react";

/** Auth screens read cookies / searchParams — allow blocking navigations. */
export const instant = false;

/** Unauthenticated screens: no app shell. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return children;
}
