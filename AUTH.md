# CURSOR PROMPT — Production-ready Google (Gmail) Login + User Profile for "CrewBoard"

> *How to use (for Varun):* Save this file as AUTH.md in the project root, next to PROMPT.md. Open a fresh Cursor Agent chat and say:
> "Read PROMPT.md, DECISIONS.md and AUTH.md fully. Implement AUTH.md step by step, stopping at each checkpoint."
> This prompt is for *real users*, so it puts security and reliability ahead of speed.

---

## 0. Your role and goal

You are a *Senior Principal Engineer* specialising in authentication and security. Implement *Sign in with Google* (any Gmail or Google Workspace account) using *Supabase Auth, and a **Profile page* where each signed-in user can see and edit their own details. Real people will use this, so it must be secure, reliable on desktop and mobile, and easy to understand.

If some of this already exists from Phase 1 of PROMPT.md, *audit it against this spec*, fix the gaps, and don't duplicate code.

---

## 1. Rules
1. Use *@supabase/ssr* with *cookie-based sessions* (works with the Next.js App Router, server components, server actions and middleware). Never store tokens in localStorage.
2. Use the *PKCE flow* (the default in @supabase/ssr). Exchange the code for a session on the server in /auth/callback.
3. On the server, always trust *supabase.auth.getUser()*, which re-validates with Supabase. Never use getSession() alone to make security decisions.
4. The *service-role key must never reach the browser.* Use it only in server-only files (import 'server-only').
5. Only request the scopes *openid email profile*. No Gmail-inbox, Drive or contacts access, since that would need Google's lengthy security review.
6. Every new table or column ships with *RLS* and a migration file.
7. Don't run anything against the production Supabase project from your machine. Use local Supabase (supabase start) for development and tests.
8. Ask me before adding paid services or changing the product behaviour described here.

---

## 2. Manual setup you must walk me through (Checkpoint 1)

Before writing code, give me a *numbered, click-by-click checklist* (plain language, no jargon) for the following, and wait until I confirm each part is done:

*A. Google Cloud Console*
1. Create a project ("CrewBoard").
2. *OAuth consent screen / Google Auth Platform:* User type *External. Fill in app name, support email, app logo (optional), app home page, **privacy policy URL, **terms URL*, and authorised domains (my production domain + supabase.co, or my custom auth domain).
3. Scopes: only openid, .../auth/userinfo.email, .../auth/userinfo.profile.
4. *Publishing status:* explain the difference:
   - Testing mode: only listed test users (up to 100) can sign in, and their sign-ins expire after about 7 days, so they have to sign in again often.
   - In production mode: anyone can sign in. With only the basic scopes, this usually doesn't need Google's full verification, but Google may still ask to verify branding (name, logo, domain) if a logo is uploaded.
   - Recommend: *push to production* before inviting real testers, and keep our own invite list (Section 4) as the gatekeeper.
5. Create an *OAuth Client ID* (type: Web application):
   - Authorised JavaScript origins: http://localhost:3000, my production URL (and the Vercel preview pattern if used).
   - Authorised redirect URI: https://<project-ref>.supabase.co/auth/v1/callback (and the local Supabase callback http://127.0.0.1:54321/auth/v1/callback for development).
6. Copy the Client ID and Client Secret.

*B. Supabase dashboard*
1. Authentication → Providers → *Google*: enable it and paste the Client ID and Secret.
2. Authentication → URL Configuration: *Site URL* = my production URL; *Redirect URLs* = http://localhost:3000/auth/callback, https://<prod-domain>/auth/callback, and the preview pattern if used.
3. Note the option of a *custom auth domain* (e.g. auth.mydomain.com) so the Google screen shows my domain instead of <ref>.supabase.co. It's a paid add-on, so mark it optional.
4. For local development: add the Google provider to supabase/config.toml using env vars (SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID, SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET).

*C. Env vars* — create .env.example (no real values) and tell me which go into Vercel:
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (or the newer publishable key), SUPABASE_SERVICE_ROLE_KEY (server only), NEXT_PUBLIC_SITE_URL, AUTH_MODE (invite_only | open), ADMIN_EMAILS (comma-separated, used only for the first workspace bootstrap).

*Stop and wait for my confirmation.*

---

## 3. Sign-in flow (what the user experiences)

1. */login page:* the app logo, a friendly tagline, one big *"Continue with Google"* button with the official Google "G" (follow Google's button branding guidelines), and small links to the Privacy Policy and Terms. Show a loading state on the button after it's clicked, and disable double-clicks.
2. Clicking it calls signInWithOAuth({ provider: 'google', options: { redirectTo: `${SITE_URL}/auth/callback?next=<path>, queryParams: { prompt: 'select_account' } } })`, so users with several Google accounts can pick one.
3. Google shows its account chooser and consent screen → it redirects to Supabase → then to */auth/callback*.
4. */auth/callback route handler* (server):
   - Exchanges the code for a session (exchangeCodeForSession) and sets cookies.
   - Validates next: allow *relative paths only* (it must start with / and not //), otherwise use /home. This prevents open-redirect attacks.
   - Runs the *access check* (Section 4). If it fails, signs the user out and redirects to /not-invited.
   - First-time user → /onboarding. Returning user → next or /home.
   - On any error (user cancelled, expired code, provider error) → /login?error=<code> with a friendly message ("Sign-in was cancelled — try again", "That link expired — please sign in again"). Never show raw error text.
5. *middleware.ts:* refreshes the session cookie on every request (the standard @supabase/ssr middleware pattern). It redirects signed-out users from protected routes to /login?next=<path>, and signed-in users away from /login to /home. Exclude static files, images and /auth/callback from the matcher.
6. *Sign out:* a button in the avatar menu and on the Profile page → server action → signOut() → /login. Also add *"Sign out of all devices"* (signOut({ scope: 'global' })).
7. *Sessions:* sessions persist across browser restarts and refresh automatically. An expired session sends the user to /login and returns them to where they were afterwards.
8. *Mobile / PWA:* the flow must work in mobile Safari and Chrome and when the app is installed as a PWA. Test that the redirect returns to the app correctly. Avoid pop-up-based login, since mobile browsers block pop-ups.
9. *In-app browsers:* Google blocks sign-in inside some embedded browsers (e.g. links opened inside Instagram or WhatsApp). Detect common in-app browser user agents and show a banner: "Open this page in Chrome/Safari to sign in", with a copy-link button.

---

## 4. Who is allowed in (access control)

Controlled by the AUTH_MODE env var:
- *invite_only (default):* a user can enter only if their email is in workspace_invites (not revoked) or they're already an active member. The first-ever sign-in by an email in ADMIN_EMAILS creates the workspace and becomes its first member.
- *open:* any Google account can sign in and gets added to the default workspace. Useful for wider testing later.

Rules:
- Compare emails *lower-cased and trimmed*. Only accept accounts where Google reports the email as verified (email_verified = true in the identity data).
- *Enforce the check in the database too, not just in the callback.* RLS uses an is_workspace_member(workspace_id) helper, so a signed-in non-member who calls the API directly sees nothing.
- Show the /not-invited page with: "You're not on the crew yet", the email they tried, a "Try a different Google account" button (signs out, then re-opens the account chooser), and a contact line.
- When an invited user signs in, mark the invite accepted_at and create their workspace_members row in the same transaction.

---

## 5. Data model

profiles is created automatically for every new auth user by a *Postgres trigger* on auth.users insert (a security definer function with search_path set explicitly):

sql
profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,               -- from Google; user can edit
  avatar_url text,              -- from Google; user can replace by uploading
  google_avatar_url text,       -- always keep the original
  role_title text,              -- e.g. "Video Editor"
  emoji_status text,            -- e.g. "🎬 On shoot"
  bio text,                     -- max 160 chars
  phone_whatsapp text,          -- optional; E.164 format, e.g. +919876543210
  timezone text default 'Asia/Kolkata',
  work_start time default '10:00',
  work_end time default '19:00',
  notification_prefs jsonb default '{}',
  onboarding_completed_at timestamptz,
  last_seen_at timestamptz,
  terms_accepted_at timestamptz,  -- recorded during onboarding
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
)

- On each sign-in, refresh email and google_avatar_url from Google, but *never overwrite* a name or avatar the user customised.
- *RLS:* any member of the same workspace can *read* basic profile fields (name, avatar, role title, emoji status, bio). Only the *owner* can update their own row. Sensitive fields (phone_whatsapp, notification_prefs) are readable only by the owner. Use a separate view or column-level approach (e.g. a public_profiles view) so teammates can't read them.
- *Avatar storage:* bucket avatars, path <user_id>/avatar.<ext>. Only the owner can write; workspace members can read. Accept JPG, PNG or WebP up to 2 MB, then crop to a square and resize to 256×256 on upload.

---

## 6. Onboarding (first sign-in only)
A 3-step, skippable-but-finishable flow with a progress dots indicator:
1. *"Is this you?"* — name and avatar pre-filled from Google; edit if needed.
2. *"What do you do?"* — role title, emoji status (picker), optional WhatsApp number with an explanation of why ("Get task alerts on WhatsApp — you can turn this off any time").
3. *"House rules"* — a short summary plus a checkbox: "I agree to the Terms and Privacy Policy" (required). Store terms_accepted_at. Then a little confetti 🎉 → My Day.

A user who leaves halfway resumes at the step they left on next time. The app is unusable until onboarding_completed_at is set (middleware redirects to /onboarding).

---

## 7. Profile page

*/profile (my own profile):*
- *Header card:* large avatar (click to change), name, role title, emoji status, email (read-only, with a Google badge: "Signed in with Google"), "Member since <date>".
- *Stats strip* (if those features exist): tasks completed, current streak 🔥, XP, badges earned (hover shows details).
- *Edit details form:* name, role title, emoji status, bio, WhatsApp number (validated, with country code defaulting to +91), timezone (searchable list), working hours. Use react-hook-form + zod. Save with optimistic UI and a "Saved ✓" toast. Warn about unsaved changes when navigating away.
- *Avatar:* upload a new photo (crop to square in the browser), or "Use my Google photo" to revert.
- *Notifications:* per-channel toggles (in-app / email / WhatsApp) per notification type (link to or embed the settings from PROMPT.md 7.14).
- *Account & security:*
  - Sign-in method: Google (email shown); last sign-in time and device/browser if available.
  - "Sign out" and "Sign out of all devices".
  - *"Download my data"* → a JSON file with the user's profile, tasks created, comments, time logs and standups.
  - *"Delete my account"* → a typed confirmation ("DELETE") → the profile is soft-deleted and anonymised to "Former member" (their past comments and activity stay readable for the team, as required by the activity log). The auth user is removed through a server-only admin call. Explain clearly what's kept and what's removed before they confirm.

*/team/[userId] (someone else's profile, read-only):* avatar, name, role title, emoji status, bio, member since, stats, and recent public activity. *Never* shows their WhatsApp number, email preferences or account controls.

*Avatar menu (top bar):* avatar + name → My profile, Settings, Sign out.

---

## 8. Legal pages (needed for the Google consent screen and for real users)
Create simple, readable /privacy and /terms pages, reachable without signing in. Write them as *clearly marked drafts with placeholders* ([Company legal name], [Contact email], [Address]) for me to review. Cover:
- what data is collected (Google name, email, photo; content users create; optional WhatsApp number);
- why it's collected and that it's never sold;
- who processes it (Supabase, Vercel, Resend, Meta WhatsApp);
- how to download or delete data;
- contact details for privacy requests.

Add a note to DECISIONS.md that these drafts must be reviewed by me, ideally with legal advice, before public launch, considering India's DPDP Act.

---

## 9. Security checklist (implement all, then verify)
- [ ] PKCE + server-side code exchange; cookies are HttpOnly, Secure (in production), SameSite=Lax.
- [ ] next redirect parameter only allows relative paths (open-redirect test included).
- [ ] Server code uses getUser() for auth decisions; every server action re-checks the user.
- [ ] RLS on profiles, workspace_members, workspace_invites and the avatars bucket; sensitive profile fields hidden from teammates.
- [ ] Invite check enforced in the database, not only in the UI.
- [ ] Service-role key only in server-only modules; build output searched to prove it isn't in the client bundle.
- [ ] Security headers in next.config (Content-Security-Policy that allows Google and Supabase, X-Frame-Options: DENY, Referrer-Policy: strict-origin-when-cross-origin, Permissions-Policy).
- [ ] Rate limiting on profile updates and avatar uploads (e.g. 30 per minute per user).
- [ ] Inputs validated with zod on client *and* server; profile text fields are sanitised before display (no HTML injection via name or bio).
- [ ] No personal data in URLs, logs or error messages sent to the browser.
- [ ] The test-only login path from TESTING.md exists only when NODE_ENV=test, with a test proving it's off in production.

---

## 10. Tests (add to the suites from TESTING.md)
*Unit / integration:*
- next parameter validation (relative OK; //evil.com, https://evil.com, /\evil.com rejected).
- Access check: invited, already a member, revoked invite, not invited, mixed-case email, unverified email, AUTH_MODE=open.
- Profile trigger creates a row with Google data; a second sign-in doesn't overwrite a custom name or avatar.
- RLS: owner can update their own profile; a teammate can read public fields but not phone_whatsapp; an outsider sees nothing; nobody can update someone else's profile.
- Account deletion anonymises the profile and keeps activity history readable.

*E2E (Playwright):* Google itself can't be automated, so use the test-only login path (local Supabase admin API or Inbucket magic link) to simulate a Google sign-in with realistic user_metadata (name, avatar, email_verified).
- First sign-in → onboarding (all 3 steps) → My Day; quit halfway → resume at the same step.
- Returning user → straight to /home; deep link /projects/x/board while signed out → login → back to that board.
- Non-invited user → /not-invited → "Try a different account" signs them out.
- Profile: edit every field, upload an avatar (valid and invalid file), revert to the Google photo, unsaved-changes warning, view a teammate's profile (no private fields visible).
- Sign out; sign out of all devices (a second browser context loses access on its next request).
- Download my data; delete my account.
- Mobile profile (iPhone and Android viewports): login page, onboarding and profile all usable.

*Manual real-Google test (I'll do this; give me the script):* a short checklist to run on the deployed site with 2–3 real Gmail accounts: desktop Chrome, mobile Safari, mobile Chrome, the installed PWA, an in-app browser (open the link from WhatsApp), an account with several Google profiles, a non-invited account, cancelling on the Google screen.

---

## 11. Checkpoints
1. *Setup checklist* (Section 2) → wait for my confirmation.
2. *Sign-in flow, middleware, access control, data model and RLS* done → report and show me the tests passing.
3. *Onboarding + Profile pages + legal drafts* done → screenshots of login, onboarding steps, my profile and a teammate's profile (desktop + mobile).
4. *Security checklist and all tests green* → final report with the manual real-Google test script and a *"Go-live checklist"*: Google app published to production, Supabase redirect URLs set for the production domain, Vercel env vars set, invites added for the first testers, legal pages reviewed.

*Start with Checkpoint 1 now.*
