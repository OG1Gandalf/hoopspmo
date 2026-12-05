import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loginErrorMessage, safeNextPath } from "@/lib/auth/redirect";
import { LoginButton } from "@/components/auth/login-button";
import { InAppBrowserBanner } from "@/components/auth/in-app-browser-banner";
import { Logo } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<LoginShell next="/profile" error={null} />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const error = params.error ? loginErrorMessage(params.error) : null;
  return <LoginShell next={next} error={error} />;
}

function LoginShell({ next, error }: { next: string; error: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4">
      <InAppBrowserBanner />
      <div className="w-full max-w-sm rounded-3xl bg-card p-8 shadow-xs">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <p className="mt-4 text-lg font-extrabold tracking-tight">Welcome to hoops</p>
          <p className="mt-1 text-sm text-muted-foreground">The crew&apos;s board for shoots, reels and client work.</p>
        </div>

        {error ? (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-destructive/10 px-3 py-2 text-center text-sm font-semibold text-destructive"
          >
            {error}
          </p>
        ) : null}

        <LoginButton next={next} />

        <p className="mt-6 text-center text-xs text-muted-foreground">
          By continuing you agree to our{" "}
          <Link href="/privacy" className="font-semibold underline-offset-2 hover:underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="font-semibold underline-offset-2 hover:underline">
            Terms
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
