import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/shell/logo";

type Props = {
  kind: "env" | "database";
  detail?: string;
};

export function SetupScreen({ kind, detail }: Props) {
  return (
    <div className="bg-blobs grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-xl space-y-6">
        <Logo />
        <Card>
          <CardHeader>
            <CardTitle className="text-xl font-extrabold">
              {kind === "env" ? "Almost there: connect Supabase" : "Almost there: set up the database"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed">
            {kind === "env" ? (
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  Locally: copy <code className="rounded bg-muted px-1.5 py-0.5">.env.example</code> to{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5">.env.local</code>.
                </li>
                <li>
                  On Vercel: set <code className="rounded bg-muted px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Project
                  Settings → Environment Variables, then redeploy.
                </li>
                <li>
                  Paste your Supabase <strong>Project URL</strong> and <strong>anon / publishable key</strong>{" "}
                  (Project Settings → API).
                </li>
              </ol>
            ) : (
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  Run the files in <code className="rounded bg-muted px-1.5 py-0.5">supabase/migrations</code> in order
                  (SQL Editor, or <code className="rounded bg-muted px-1.5 py-0.5">supabase db push</code>).
                </li>
                <li>
                  Then run <code className="rounded bg-muted px-1.5 py-0.5">supabase/seed.sql</code> for the demo data.
                </li>
                <li>Refresh this page.</li>
              </ol>
            )}
            {detail ? <p className="rounded-lg bg-muted p-3 text-muted-foreground">{detail}</p> : null}
            <p className="text-muted-foreground">Full steps are in the README.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
