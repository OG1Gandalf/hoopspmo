# Bugs

Log format (QA prompt). Newest at the top.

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
