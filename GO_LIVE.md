# Go-live checklist + manual Google test script

## Go-live checklist

1. **Google Auth Platform / Cloud Console**
   - [ ] App name **Hoops** (not CrewBoard)
   - [ ] Privacy + Terms URLs point at production `/privacy` and `/terms`
   - [ ] Scopes: `openid`, `email`, `profile` only
   - [ ] Publishing status: **Production** (or Testing with listed testers only)
   - [ ] OAuth Web client: JS origins = production URL + `http://localhost:3000`
   - [ ] Redirect URI = `https://<project-ref>.supabase.co/auth/v1/callback`

2. **Supabase**
   - [ ] Google provider enabled with Client ID/Secret
   - [ ] Site URL = production URL
   - [ ] Redirect URLs include `https://<prod>/auth/callback` and `http://localhost:3000/auth/callback`
   - [ ] Migrations through `20261205170000_auth_security.sql` applied
   - [ ] Seed (optional) + first invites in `workspace_invites` for real Gmail addresses

3. **Vercel (or host)**
   - [ ] `NEXT_PUBLIC_SUPABASE_URL`
   - [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - [ ] `SUPABASE_SERVICE_ROLE_KEY` (server only)
   - [ ] `NEXT_PUBLIC_SITE_URL` = production origin (no trailing slash)
   - [ ] `AUTH_MODE=invite_only` (or `open` for a short test window)
   - [ ] `ADMIN_EMAILS` = first admin Gmail(s)

4. **Legal**
   - [ ] Replace `[Company legal name]`, `[Contact email]`, `[Address]` on `/privacy` and `/terms`
   - [ ] Owner review (ideally legal counsel / DPDP) — see DECISIONS.md

5. **Invites**
   - [ ] Add tester emails in Team → Invites (or SQL) before asking them to sign in

6. **Smoke**
   - [ ] `npm run build && npm run check:bundle && npm test`

---

## Manual real-Google test script

Use **2–3 real Gmail accounts**. One invited admin, one invited teammate, one **not** invited.

### A. Desktop Chrome
1. Open production `/login` → **Continue with Google** → pick invited admin → finish onboarding (all 3 steps) → land on My Day.
2. Sign out → sign in again → skip onboarding → `/home`.
3. While signed out, open a deep link e.g. `/board` → login → return to `/board`.
4. Open `/profile`: edit name/bio/WhatsApp, save, reload; upload JPG avatar; **Use my Google photo**; leave dirty fields and try to close tab (browser warn).
5. Download my data (JSON downloads). Do **not** delete yet.

### B. Second browser / account
6. Sign in as invited teammate → onboarding → My Day.
7. Open admin’s `/team/[id]` — see name/bio/stats; **no** WhatsApp, email prefs, or account controls.
8. Sign out of all devices on admin (Profile) → teammate stays; admin’s other session should lose access on next navigation.

### C. Non-invited
9. Sign in with the third Gmail → `/not-invited` shows email → **Try a different Google account** → account chooser again.

### D. Cancel / multi-account
10. Start Google sign-in → cancel → friendly message on `/login`, no raw OAuth error.
11. Account with several Google profiles → chooser appears (`prompt=select_account`).

### E. Mobile Safari + Chrome
12. Repeat login, onboarding step 1→2 leave and resume, and `/profile` edit on both browsers. Layout usable; no horizontal overflow on form.

### F. In-app browser
13. Send production login link in WhatsApp → open in-app → banner tells you to open in Safari/Chrome; copy link works.

### G. PWA (when installed)
14. If the app is installed to home screen, complete Google redirect and return into the installed app (or note redirect landed in Safari — record result).

### H. Delete (destructive — use a throwaway invited account)
15. Profile → Delete → type `DELETE` → redirected to login; old comments still show **Former member** for the team.

Record pass/fail + browser versions. Fix blockers before inviting the whole crew.
