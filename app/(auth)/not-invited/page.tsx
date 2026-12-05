import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { Logo } from "@/components/shell/logo";
import { TryDifferentAccount } from "@/components/auth/try-different-account";

export const metadata: Metadata = { title: "Not invited" };

export default function NotInvitedPage() {
  return (
    <Suspense fallback={<NotInvitedShell email={null} />}>
      <NotInvitedContent />
    </Suspense>
  );
}

async function NotInvitedContent() {
  const jar = await cookies();
  const email = jar.get("hoops_not_invited_email")?.value ?? null;
  return <NotInvitedShell email={email} />;
}

function NotInvitedShell({ email }: { email: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-3xl bg-card p-8 text-center shadow-xs">
        <Logo />
        <h1 className="mt-6 text-xl font-extrabold tracking-tight">You&apos;re not on the crew yet</h1>
        {email ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as <span className="font-semibold text-foreground">{email}</span>
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Ask a teammate to invite your Google email.</p>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <TryDifferentAccount />
          <p className="text-xs text-muted-foreground">
            Need an invite? Email your workspace admin, or{" "}
            <Link href="/login" className="font-semibold underline-offset-2 hover:underline">
              go back
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
