"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { saveOnboardingStep } from "@/app/actions/profile";
import { Logo } from "@/components/shell/logo";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confettiBurst } from "@/lib/fun";
import { STATUS_OPTIONS } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

export type OnboardingProfile = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  roleTitle: string | null;
  emojiStatus: string | null;
  phoneWhatsapp: string | null;
  onboardingStep: number;
};

function ProgressDots({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="flex items-center justify-center gap-2" aria-label={`Step ${step} of 3`}>
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={cn(
            "size-2.5 rounded-full transition-colors",
            n <= step ? "bg-primary" : "bg-muted-foreground/25",
          )}
        />
      ))}
    </div>
  );
}

export function OnboardingWizard({ profile }: { profile: OnboardingProfile }) {
  const router = useRouter();
  const initialStep = useMemo(() => {
    const s = profile.onboardingStep;
    if (s >= 3) return 3 as const;
    if (s === 2) return 2 as const;
    return 1 as const;
  }, [profile.onboardingStep]);

  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [busy, setBusy] = useState(false);
  const [fullName, setFullName] = useState(profile.fullName);
  const [roleTitle, setRoleTitle] = useState(profile.roleTitle ?? "");
  const [emojiStatus, setEmojiStatus] = useState(profile.emojiStatus ?? "");
  const [phone, setPhone] = useState(profile.phoneWhatsapp ?? "+91");
  const [accepted, setAccepted] = useState(false);

  const go = async (next: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setBusy(true);
    const res = await next();
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Couldn't save");
      return;
    }
    after?.();
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-3xl bg-card p-8 shadow-xs">
        <div className="flex flex-col items-center gap-4">
          <Logo />
          <ProgressDots step={step} />
        </div>

        {step === 1 ? (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="text-xl font-extrabold">Is this you?</h1>
              <p className="mt-1 text-sm text-muted-foreground">Pulled from Google — tweak if you like.</p>
            </div>
            <div className="flex justify-center">
              <PersonAvatar
                person={{ id: profile.id, full_name: fullName || "You", avatar_url: profile.avatarUrl }}
                size="lg"
                className="size-20"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ob-name">Display name</Label>
              <Input
                id="ob-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={80}
                autoComplete="name"
              />
            </div>
            <Button
              className="w-full rounded-xl"
              disabled={busy || !fullName.trim()}
              onClick={() =>
                void go(
                  () => saveOnboardingStep({ step: 2, fullName }),
                  () => setStep(2),
                )
              }
            >
              Continue
            </Button>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="text-xl font-extrabold">What do you do?</h1>
              <p className="mt-1 text-sm text-muted-foreground">Helps the crew know who&apos;s who.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ob-role">Role title</Label>
              <Input
                id="ob-role"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Video Editor"
                maxLength={60}
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                      emojiStatus === opt
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted/60",
                    )}
                    onClick={() => setEmojiStatus(emojiStatus === opt ? "" : opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ob-wa">WhatsApp (optional)</Label>
              <Input
                id="ob-wa"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
                inputMode="tel"
              />
              <p className="text-xs text-muted-foreground">
                Get task alerts on WhatsApp — you can turn this off any time. Use international format.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" className="rounded-xl" disabled={busy} onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                className="flex-1 rounded-xl"
                disabled={busy}
                onClick={() =>
                  void go(
                    () =>
                      saveOnboardingStep({
                        step: 3,
                        roleTitle: roleTitle || null,
                        emojiStatus: emojiStatus || null,
                        phoneWhatsapp: phone.trim() === "+91" || phone.trim() === "" ? null : phone.trim(),
                      }),
                    () => setStep(3),
                  )
                }
              >
                Continue
              </Button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div className="text-center">
              <h1 className="text-xl font-extrabold">House rules</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Hoops is for invited teammates. Be kind with other people&apos;s work, keep invites private, and use a
                Google account you control.
              </p>
            </div>
            <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
              <Checkbox
                checked={accepted}
                onCheckedChange={(v) => setAccepted(v === true)}
                className="mt-0.5"
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="font-semibold underline-offset-2 hover:underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" target="_blank" className="font-semibold underline-offset-2 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <div className="flex gap-2">
              <Button variant="ghost" className="rounded-xl" disabled={busy} onClick={() => setStep(2)}>
                Back
              </Button>
              <Button
                className="flex-1 rounded-xl"
                disabled={busy || !accepted}
                onClick={() =>
                  void go(
                    () => saveOnboardingStep({ step: 3, finish: true }),
                    () => {
                      void confettiBurst();
                      router.replace("/profile");
                      router.refresh();
                    },
                  )
                }
              >
                {busy ? "Saving…" : "Join My Day"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
