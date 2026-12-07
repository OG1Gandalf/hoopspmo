import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Logo } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <Suspense fallback={<Shell token="" />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const params = await searchParams;
  return <Shell token={params.token?.trim() ?? ""} />;
}

function Shell({ token }: { token: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-3xl bg-card p-8 shadow-xs">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <p className="mt-4 text-lg font-extrabold tracking-tight">Set a new password</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a new password, then you’ll be signed in automatically.
          </p>
        </div>
        <ResetPasswordForm token={token} />
        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link href="/login" className="font-semibold underline-offset-2 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
