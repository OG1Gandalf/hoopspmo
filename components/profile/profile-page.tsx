"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { Flame, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  deleteMyAccount,
  downloadMyData,
  saveNotificationPrefs,
  saveProfileDetails,
} from "@/app/actions/profile";
import { switchWorkspace } from "@/app/actions/workspace";
import { BadgeIcon } from "@/components/fun/badge-icon";
import { useIdentity } from "@/components/identity/identity-provider";
import { AvatarEditor } from "@/components/profile/avatar-editor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { useBadges } from "@/lib/hooks/use-badges";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  STATUS_OPTIONS,
  TIMEZONE_OPTIONS,
  profileDetailsSchema,
  type NotificationPrefs,
  type ProfileDetailsInput,
} from "@/lib/profile/schema";
import type { OwnProfile } from "@/lib/queries/profile";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

export function ProfilePage({
  profile: initial,
  lastSignInAt,
}: {
  profile: OwnProfile;
  lastSignInAt: string | null;
}) {
  const router = useRouter();
  const { me, workspace, myWorkspaces } = useIdentity();
  const [switchingTeam, startSwitchTeam] = useTransition();
  const { tasks } = useTasks();
  const { statusById } = useLookups();
  const { badges, byUser } = useBadges();
  const [profile, setProfile] = useState(initial);
  const [prefs, setPrefs] = useState<NotificationPrefs>(initial.notificationPrefs);
  const [prefsBusy, startPrefs] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);

  const completedCount = useMemo(() => {
    if (!me) return 0;
    return tasks.filter((t) => t.assigneeId === me.id && statusById.get(t.statusId)?.category === "done").length;
  }, [tasks, me, statusById]);

  const earned = byUser.get(profile.id) ?? [];

  const form = useForm<ProfileDetailsInput>({
    resolver: zodResolver(profileDetailsSchema),
    defaultValues: {
      fullName: profile.fullName,
      roleTitle: profile.roleTitle ?? "",
      emojiStatus: profile.emojiStatus,
      bio: profile.bio ?? "",
      phoneWhatsapp: profile.phoneWhatsapp ?? "",
      timezone: profile.timezone,
      workStart: profile.workStart,
      workEnd: profile.workEnd,
    },
  });

  const dirty = form.formState.isDirty;

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const onSave = form.handleSubmit(async (values) => {
    const res = await saveProfileDetails(values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const parsed = profileDetailsSchema.parse(values);
    setProfile((p) => ({
      ...p,
      fullName: parsed.fullName,
      roleTitle: parsed.roleTitle,
      emojiStatus: parsed.emojiStatus,
      bio: parsed.bio,
      phoneWhatsapp: parsed.phoneWhatsapp,
      timezone: parsed.timezone,
      workStart: parsed.workStart,
      workEnd: parsed.workEnd,
    }));
    form.reset({
      fullName: parsed.fullName,
      roleTitle: parsed.roleTitle ?? "",
      emojiStatus: parsed.emojiStatus,
      bio: parsed.bio ?? "",
      phoneWhatsapp: parsed.phoneWhatsapp ?? "",
      timezone: parsed.timezone,
      workStart: parsed.workStart,
      workEnd: parsed.workEnd,
    });
    toast.success("Saved ✓");
    router.refresh();
  });

  const signOut = async (scope: "local" | "global") => {
    setSignOutBusy(true);
    await getBrowserSupabase().auth.signOut({ scope });
    router.replace("/login");
    router.refresh();
  };

  const savePrefs = (next: NotificationPrefs) => {
    setPrefs(next);
    startPrefs(async () => {
      const res = await saveNotificationPrefs(next);
      if (!res.ok) toast.error(res.error);
      else toast.success("Notification prefs saved");
    });
  };

  const onDownload = async () => {
    try {
      const data = await downloadMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hoops-data-${profile.id.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Download started");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed");
    }
  };

  const onDelete = async () => {
    setDeleteBusy(true);
    const res = await deleteMyAccount(deleteConfirm);
    setDeleteBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Account deleted");
    router.replace("/login");
    router.refresh();
  };

  const tzOptions = TIMEZONE_OPTIONS.map((z) => ({ value: z, label: z }));
  const statusOptions = [
    ...STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
    ...(profile.emojiStatus && !(STATUS_OPTIONS as readonly string[]).includes(profile.emojiStatus)
      ? [{ value: profile.emojiStatus, label: profile.emojiStatus }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-16">
      <header className="rounded-2xl bg-card p-5 shadow-xs">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <AvatarEditor
            profileId={profile.id}
            authUserId={profile.authUserId ?? profile.id}
            fullName={form.watch("fullName") || profile.fullName}
            avatarUrl={profile.avatarUrl}
            googleAvatarUrl={profile.googleAvatarUrl}
            onChanged={(url) => setProfile((p) => ({ ...p, avatarUrl: url }))}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight">
              {form.watch("fullName") || profile.fullName}
            </h1>
            <p className="text-sm text-muted-foreground">{form.watch("roleTitle") || "No role yet"}</p>
            {form.watch("emojiStatus") ? <p className="text-sm">{form.watch("emojiStatus")}</p> : null}
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{profile.email}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                Signed in with email
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              Member since {format(parseISO(profile.createdAt), "d MMM yyyy")}
            </p>
          </div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Tasks done" value={String(completedCount)} />
        <Stat
          label="Streak"
          value={
            <span className="inline-flex items-center gap-1">
              <Flame className="size-4 text-amber-500" aria-hidden />
              {profile.currentStreak}
            </span>
          }
        />
        <Stat label="XP" value={String(profile.xp)} />
        <Stat label="Badges" value={String(earned.length)} />
      </section>

      {earned.length > 0 ? (
        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <h2 className="mb-3 font-extrabold">Badges</h2>
          <div className="flex flex-wrap gap-2">
            {earned.map((e) => {
              const badge = badges.find((b) => b.id === e.badgeId);
              if (!badge) return null;
              return (
                <div
                  key={e.badgeId}
                  title={`${badge.name}: ${badge.description}`}
                  className="flex items-center gap-2 rounded-xl border border-border px-2.5 py-1.5"
                >
                  <BadgeIcon code={badge.code} />
                  <span className="text-xs font-bold">{badge.name}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl bg-card p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-extrabold">Edit details</h2>
          {dirty ? <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Unsaved changes</span> : null}
        </div>
        <form className="space-y-4" onSubmit={(e) => void onSave(e)}>
          <Field label="Name" error={form.formState.errors.fullName?.message}>
            <Input {...form.register("fullName")} maxLength={80} />
          </Field>
          <Field label="Role title" error={form.formState.errors.roleTitle?.message}>
            <Input {...form.register("roleTitle")} placeholder="Video Editor" maxLength={60} />
          </Field>
          <Field label="Status" error={form.formState.errors.emojiStatus?.message}>
            <Controller
              control={form.control}
              name="emojiStatus"
              render={({ field }) => (
                <OptionSelect
                  value={field.value}
                  onValueChange={field.onChange}
                  options={statusOptions}
                  noneLabel="No status"
                  placeholder="Pick a status"
                />
              )}
            />
          </Field>
          <Field label="Bio" error={form.formState.errors.bio?.message}>
            <Textarea {...form.register("bio")} rows={3} maxLength={160} placeholder="A short line about you" />
          </Field>
          <Field label="WhatsApp" error={form.formState.errors.phoneWhatsapp?.message}>
            <Input {...form.register("phoneWhatsapp")} placeholder="+919876543210" inputMode="tel" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Timezone" error={form.formState.errors.timezone?.message}>
              <Controller
                control={form.control}
                name="timezone"
                render={({ field }) => (
                  <OptionSelect value={field.value} onValueChange={field.onChange} options={tzOptions} />
                )}
              />
            </Field>
            <Field label="Work start" error={form.formState.errors.workStart?.message}>
              <Input type="time" {...form.register("workStart")} />
            </Field>
            <Field label="Work end" error={form.formState.errors.workEnd?.message}>
              <Input type="time" {...form.register("workEnd")} />
            </Field>
          </div>
          <Button type="submit" className="rounded-xl" disabled={form.formState.isSubmitting || !dirty}>
            {form.formState.isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </form>
      </section>

      <section className="rounded-2xl bg-card p-5 shadow-xs">
        <h2 className="mb-1 font-extrabold">Notifications</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Email and WhatsApp delivery lands in Phase 6 — toggles are saved so you&apos;re ready.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Type</th>
                {NOTIFICATION_CHANNELS.map((c) => (
                  <th key={c.key} className="px-2 py-2 font-semibold">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_TYPES.map((t) => (
                <tr key={t.key} className="border-b border-border/60">
                  <td className="py-2.5 pr-3 font-medium">{t.label}</td>
                  {NOTIFICATION_CHANNELS.map((c) => (
                    <td key={c.key} className="px-2 py-2.5">
                      <Checkbox
                        checked={Boolean(prefs[t.key]?.[c.key])}
                        disabled={prefsBusy}
                        onCheckedChange={(checked) => {
                          const next = {
                            ...prefs,
                            [t.key]: { ...prefs[t.key], [c.key]: checked === true },
                          };
                          savePrefs(next);
                        }}
                        aria-label={`${t.label} via ${c.label}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold">My teams</h2>
            <p className="text-xs text-muted-foreground">
              Every team keeps its own clients and projects. Switch anytime — nothing is ever deleted.
            </p>
          </div>
        </div>
        <ul className="space-y-1.5">
          {myWorkspaces.map((ws) => {
            const current = ws.id === workspace.id;
            return (
              <li
                key={ws.id}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                  current ? "border-foreground/20 bg-muted/40" : "border-border",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{ws.name}</p>
                  <p className="text-xs capitalize text-muted-foreground">
                    {ws.role}
                    {current ? " · viewing now" : ""}
                  </p>
                </div>
                {current ? null : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    disabled={switchingTeam}
                    onClick={() =>
                      void switchWorkspace(ws.id).then((res) => {
                        if (!res.ok) {
                          toast.error(res.error);
                          return;
                        }
                        startSwitchTeam(() => {
                          window.location.reload();
                        });
                      })
                    }
                  >
                    Switch
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-4 rounded-2xl bg-card p-5 shadow-xs">
        <h2 className="font-extrabold">Account &amp; security</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-x-3">
            <dt className="text-muted-foreground">Sign-in</dt>
            <dd className="font-medium">Google · {profile.email}</dd>
          </div>
          {lastSignInAt ? (
            <div className="flex flex-wrap gap-x-3">
              <dt className="text-muted-foreground">Last sign-in</dt>
              <dd className="font-medium">{format(parseISO(lastSignInAt), "d MMM yyyy · HH:mm")}</dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={signOutBusy}
            onClick={() => void signOut("local")}
          >
            <LogOut /> Sign out
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            disabled={signOutBusy}
            onClick={() => void signOut("global")}
          >
            <LogOut /> Sign out of all devices
          </Button>
          <Button type="button" variant="outline" className="rounded-xl" onClick={() => void onDownload()}>
            Download my data
          </Button>
          <Button type="button" variant="destructive" className="rounded-xl" onClick={() => setDeleteOpen(true)}>
            Delete my account
          </Button>
        </div>
      </section>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              Your profile becomes &quot;Former member&quot; and your Google sign-in is removed. Past comments, tasks and
              activity stay visible to the team so history remains readable. WhatsApp number, email and photo are cleared.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-confirm">Type DELETE to confirm</Label>
            <Input
              id="delete-confirm"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              autoComplete="off"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="rounded-xl"
              disabled={deleteBusy || deleteConfirm !== "DELETE"}
              onClick={() => void onDelete()}
            >
              {deleteBusy ? "Deleting…" : "Delete forever"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-xs">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={cn("mt-1 text-xl font-extrabold tabular-nums")}>{value}</p>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
