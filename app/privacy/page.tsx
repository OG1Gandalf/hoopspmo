import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy" };

/** DRAFT — must be reviewed before public launch (India DPDP Act). Not legal advice. */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-12 text-sm leading-relaxed">
      <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
        DRAFT for review. Placeholders in [brackets]. Not legal advice — get counsel before launch, including India&apos;s
        DPDP Act.
      </p>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="mt-1 text-muted-foreground">Last updated: draft · [Company legal name]</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Who we are</h2>
        <p>
          Hoops is operated by [Company legal name] (&quot;we&quot;). Contact for privacy requests: [Contact email],
          [Address].
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">What we collect</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Google account name, email address and profile photo when you sign in</li>
          <li>Profile details you add (role, status, bio, optional WhatsApp number, timezone, working hours)</li>
          <li>Content you create in the app (tasks, comments, standups, time logs, attachments)</li>
          <li>Basic technical data needed to keep you signed in (session cookies)</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Why we collect it</h2>
        <p>
          To run your workspace, show your profile to teammates, attribute work and activity, and — if you opt in —
          send notifications. We do not sell your personal data.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Who processes it</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Supabase — database and authentication</li>
          <li>Vercel — app hosting</li>
          <li>Google — sign-in (OAuth)</li>
          <li>Resend — email notifications (only if enabled later)</li>
          <li>Meta — WhatsApp notifications (only if enabled later)</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Your choices</h2>
        <p>
          From <strong>Profile</strong> you can download a JSON copy of your data, update or clear optional fields, or
          delete your account. Deletion anonymises your profile to &quot;Former member&quot; and removes your Google
          sign-in; past comments and activity stay readable for the team so history remains intact.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Retention</h2>
        <p>
          We keep workspace content while the workspace is active. Soft-deleted accounts keep anonymised attribution on
          historical records. Contact us to request further erasure where the law allows.
        </p>
      </section>

      <p>
        <Link href="/login" className="font-semibold underline-offset-2 hover:underline">
          Back to sign in
        </Link>
        {" · "}
        <Link href="/terms" className="font-semibold underline-offset-2 hover:underline">
          Terms of Service
        </Link>
      </p>
    </main>
  );
}
