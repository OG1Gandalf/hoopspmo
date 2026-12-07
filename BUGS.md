# Bugs

Log format (QA prompt). Newest at the top.

Full negative QA catalogue + UX/perf audit: see Cursor canvas `hoops-negative-qa.canvas.tsx`.

### BUG-014 · S2 · Auth · Forgot password needed email; none configured
- Found by: User request
- Fix: In-app one-time reset link shown on Forgot password (`password_reset_tokens` + `/reset-password`)
- Status: FIXED

### BUG-013 · S1 · Auth UX · Sign-in “can’t recall” email/password
- Found by: User report
- Root cause: Passwords are **not** stored in app tables — only bcrypt in `auth.users`. Login UI defaulted to **Create account** with `autocomplete=new-password`, so browsers/password managers did not offer saved credentials; users also tried signing in on the signup tab.
- Evidence: Live RPC matrix (`scripts/smoke-auth-email.mjs`) — register → sign-out → sign-in succeeds; wrong password / unknown email → Invalid login credentials. Public schema has **no** password column.
- Fix: Default to Sign in; persist email across tabs; `autocomplete=username` / `current-password`; auto-switch to Sign in on `email_taken`; Forgot password via Supabase reset.
- Status: FIXED (UI); backend already correct

### BUG-012 · S2 · Perf · TipTap / full task list on every authenticated page
- Found by: Mobile perf explore
- Fix: Dynamic-import TaskDrawer / CommandPalette / XpFloater; defer `useTasks` until palette open or timer running; onboarding cookie skips middleware profile RTT; `app/(app)/loading.tsx`
- Status: FIXED

### BUG-010 · S2 · Perf · Team page client query storm on mobile
- Found by: Negative QA / mobile load review
- Fix: Seed members from shell identity; pause timer/badge polls in background; admin-only invites query
- Status: FIXED

### BUG-009 · S2 · Perf · App layout sequential shell waterfall
- Found by: Negative QA
- Fix: `Promise.all([getWorkspaceAndTeam(), getSessionProfile()])` in `app/(app)/layout.tsx`
- Status: FIXED

### BUG-008 · S2 · Perf · Middleware double profile select
- Found by: Negative QA
- Fix: Single profile fetch + `hoops_onboarding` cookie fast-path in `middleware.ts`
- Status: FIXED

### BUG-007 · S2 · Invites · Invite does not notify invitee
- Found by: Team UX review
- Fix: Honest copy + “Copy signup link”; outbound email still Phase 6
- Status: MITIGATED (email deferred)

### BUG-006 · S2 · Team UX · Team buried under mobile More
- Found by: User observation + nav audit
- Fix: `Team` has `mobile: true`; Calendar moved under More
- Status: FIXED

### BUG-005 · S1 · Data · Shell picks first workspace, not membership
- Found by: Negative QA (NEG-DATA-01)
- Fix: `getWorkspaceAndTeam` resolves via active membership (most recently joined)
- Status: FIXED

### BUG-004 · S1 · AuthZ · Any member can invite/deactivate
- Found by: Negative QA (NEG-TEAM-05)
- Fix: `workspace_members.role` + `is_workspace_admin` RLS; UI gates invite/deactivate
- Status: FIXED (requires migration `20261206120000_workspace_roles_and_membership.sql`)

### BUG-003 · S2 · Team UX · Stale invite copy
- Found by: Team page review
- Fix: Auth-accurate invite copy on Team page; onboarding/terms provider-neutral
- Status: FIXED

### BUG-002 · S1 · Team UX · No create-team flow
- Found by: User observation
- Fix: Create team CTA + `create_workspace` RPC; rename for admins; register/admit join invite workspace
- Status: FIXED

### BUG-001 · S2 · Infra · Local Supabase / Docker unavailable — smoke E2E cannot run
- Found by: Phase 1 `npx supabase start`
- Steps: Install supabase CLI → `npx supabase start`
- Expected: Local stack on `127.0.0.1:54321`
- Actual: `docker: command not found (podman also not found)`
- Root cause: Docker Desktop / Podman not installed on the machine
- Fix: Owner chose **Option B** — dedicated remote test project (see `docs/TEST_SUPABASE.md`). Guard updated to allow `.env.test` with `HOOPS_USE_REMOTE_TEST_DB=1` while refusing prod host.
- Regression test: `npm run test:smoke` (pending once `.env.test` + migrations applied)
- Siblings checked: N/A (infra)
- Status: BLOCKED – needs Varun (create test project + fill `.env.test` + run migrations)

---

<!--
### BUG-001 · S1 · Area · Title
- Found by:
- Steps:
- Expected:
- Actual:
- Root cause:
- Fix:
- Regression test:
- Siblings checked:
- Status: OPEN | FIXED | BLOCKED – needs Varun
-->
