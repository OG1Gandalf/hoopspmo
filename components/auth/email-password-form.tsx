"use client";

import { useActionState, useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  registerWithEmail,
  requestPasswordReset,
  signInWithEmail,
  type AuthFormState,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const initial: AuthFormState = { ok: true };

type Mode = "signin" | "signup" | "reset";

export function EmailPasswordForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const emailId = useId();
  const passwordId = useId();

  const action = mode === "signup" ? registerWithEmail : mode === "reset" ? requestPasswordReset : signInWithEmail;
  const [state, formAction, pending] = useActionState(action, initial);

  useEffect(() => {
    if (mode === "signup" && state?.error?.toLowerCase().includes("sign in instead")) {
      setMode("signin");
    }
  }, [mode, state?.error]);

  useEffect(() => {
    setCopied(false);
  }, [state?.resetUrl]);

  const copyLink = async () => {
    if (!state?.resetUrl) return;
    try {
      await navigator.clipboard.writeText(state.resetUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      {mode !== "reset" ? (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          <button
            type="button"
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
              mode === "signin" ? "bg-card shadow-xs" : "text-muted-foreground",
            )}
            onClick={() => setMode("signin")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
              mode === "signup" ? "bg-card shadow-xs" : "text-muted-foreground",
            )}
            onClick={() => setMode("signup")}
          >
            Create account
          </button>
        </div>
      ) : (
        <div className="rounded-xl bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
          Enter your account email. We’ll show a one-time reset link on this page (no email/SMS yet).
        </div>
      )}

      <form action={formAction} className="space-y-3" key={mode}>
        <input type="hidden" name="next" value={next} />
        <div className="space-y-1.5">
          <Label htmlFor={emailId}>Email</Label>
          <Input
            id={emailId}
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="h-11 rounded-xl"
          />
        </div>

        {mode !== "reset" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={passwordId}>Password</Label>
              {mode === "signin" ? (
                <button
                  type="button"
                  className="text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setMode("reset")}
                >
                  Forgot password?
                </button>
              ) : null}
            </div>
            <Input
              id={passwordId}
              name="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={8}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              className="h-11 rounded-xl"
            />
          </div>
        ) : null}

        {state?.error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
            {state.error}
          </p>
        ) : null}

        {state?.ok && state?.message ? (
          <div className="space-y-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            <p>{state.message}</p>
            {state.resetUrl ? (
              <div className="space-y-2">
                <a
                  href={state.resetUrl}
                  className="block break-all text-xs font-medium underline underline-offset-2"
                >
                  {state.resetUrl}
                </a>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" className="rounded-lg" onClick={() => void copyLink()}>
                    {copied ? "Copied" : "Copy link"}
                  </Button>
                  <Link
                    href={state.resetUrl}
                    className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold"
                  >
                    Open reset page
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold" disabled={pending}>
          {pending
            ? "Working…"
            : mode === "signup"
              ? "Create account"
              : mode === "reset"
                ? "Generate reset link"
                : "Sign in"}
        </Button>

        {mode === "reset" ? (
          <button
            type="button"
            className="w-full text-center text-sm font-semibold text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => setMode("signin")}
          >
            Back to sign in
          </button>
        ) : null}
      </form>
    </div>
  );
}
