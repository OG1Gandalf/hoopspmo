import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of Service" };

/** DRAFT — must be reviewed before public launch. Not legal advice. */
export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-12 text-sm leading-relaxed">
      <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
        DRAFT for review. Placeholders in [brackets]. Not legal advice.
      </p>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Terms of Service</h1>
        <p className="mt-1 text-muted-foreground">Last updated: draft · [Company legal name]</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">The service</h2>
        <p>
          Hoops is an internal project tool for invited teammates of [Company legal name]. Access may be invite-only.
          You must use a Google account you control and keep invite links confidential.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Acceptable use</h2>
        <p>
          Don&apos;t misuse other people&apos;s data, attempt to access accounts or workspaces you weren&apos;t invited
          to, or upload unlawful content. We may suspend access for abuse.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Your content</h2>
        <p>
          You keep ownership of content you create. By using Hoops you allow teammates in your workspace to see work
          you share there. If you leave or delete your account, activity history may remain visible in anonymised form
          so the team&apos;s record stays readable.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Availability</h2>
        <p>
          We aim for reliable uptime but do not guarantee uninterrupted service. Features that depend on third parties
          (email, WhatsApp) may be unavailable until configured.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Contact</h2>
        <p>[Contact email] · [Address]</p>
      </section>

      <p>
        <Link href="/login" className="font-semibold underline-offset-2 hover:underline">
          Back to sign in
        </Link>
        {" · "}
        <Link href="/privacy" className="font-semibold underline-offset-2 hover:underline">
          Privacy Policy
        </Link>
      </p>
    </main>
  );
}
