"use client";

import { useActionState, useState } from "react";
import { registerWithEmail, signInWithEmail, type AuthFormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const initial: AuthFormState = { ok: true };

export function EmailPasswordForm({ next }: { next: string }) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const action = mode === "signup" ? registerWithEmail : signInWithEmail;
  const [state, formAction, pending] = useActionState(action, initial);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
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
      </div>

      <form action={formAction} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            className="h-11 rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            minLength={8}
            placeholder="At least 8 characters"
            className="h-11 rounded-xl"
          />
        </div>

        {state?.error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" className="h-12 w-full rounded-xl text-base font-semibold" disabled={pending}>
          {pending ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
