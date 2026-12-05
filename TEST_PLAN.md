# TEST_PLAN — Hoops

Phase 0 plan. Spec sources used when `PROMPT.md` is **missing from the repo**: this QA prompt (use-case catalogue), `DECISIONS.md`, `AUTH.md`, `README.md`, migrations, and `lib/` / `app/` code. **Traceability to PROMPT.md §2–12 is incomplete until that file is restored.**

---

## Phase 1 status (2026-12-05)

- Tooling installed: Vitest coverage, RTL, MSW, Playwright, axe-core, supabase CLI (npm).
- Test DB guard: **Option B** — dedicated remote test project via `.env.test` + `HOOPS_USE_REMOTE_TEST_DB=1`; refuses same host as `.env.local`.
- Playwright `@smoke` suite under `tests/e2e/smoke.spec.ts`.
- **Blocked on:** Varun creating test project + filling `.env.test` + applying migrations (see `docs/TEST_SUPABASE.md`).
- Unit tests: **31 passed** (incl. remote-test guard cases).

See `docs/TEST_SUPABASE.md`.

## Baseline (recorded 2026-12-05)

| Check | Result |
|---|---|
| `npm test` (Vitest) | **21/21 passed** · 4 files · ~0.2s |
| Coverage | **Not measured** — `@vitest/coverage-v8` not installed |
| `npm run typecheck` | Pass |
| `npm run build` | Pass (verified earlier this session) |
| `npm run check:bundle` | Pass (no service-role in client static) |
| `tests/` directory | **Absent** |
| Playwright / RTL / MSW / pgTAP / axe / Lighthouse CI | **Not installed** |
| GitHub Actions CI | **Absent** |
| `supabase` CLI | **Not found** |
| Docker | **Not found** |
| `NEXT_PUBLIC_SUPABASE_URL` host | `*.supabase.co` (**remote, not local**) |

### Existing unit tests only
- `lib/auth/redirect.test.ts` — open-redirect
- `lib/auth/access.test.ts` — invite / member / open / admin / unverified
- `lib/auth/test-login.test.ts` — test login gated to `NODE_ENV=test`
- `lib/profile/schema.test.ts` — sanitise + zod edges

### Hard stop for Phases 1+ (DB / E2E / smoke against DB)
Rule 4: **refuse non-local Supabase during tests.** Current `.env.local` points at a hosted project. Local stack (Docker + `supabase start`) is required before any seed/reset/migration/test that touches a database. Unit tests that need no DB may proceed once tooling is installed.

---

## Risk map (highest hurt first)

| Rank | Area | Why it hurts | Primary suites |
|---|---|---|---|
| R1 | **RLS / invites / outsider API** | Data leak across workspaces; outsider reads/writes | DB-RLS-*, E2E UC-03 |
| R2 | **Auth session / admit / onboarding gate** | Locked out or open door | UNIT-AUTH-*, SMK-AUTH-*, UC-01–05 |
| R3 | **Time logs & active timer** | Lost billable time; double timers | UNIT-TIME-*, UC-36–40 |
| R4 | **Activity log integrity** | Audit trail wrong or mutable | DB-ACT-*, UC-23, UC-46 |
| R5 | **Task keys / ranks / soft-delete** | Duplicate keys, corrupt board order, silent data loss | UNIT-RANK-*, UNIT-KEY-*, UC-10–17 |
| R6 | **Cycles / burndown / capacity** | Wrong planning decisions | UNIT-CYCLE-*, UC-24–29 |
| R7 | **Realtime multi-user** | Stale board, lost edits | RT-*, Phase 5 |
| R8 | **Attachments / storage** | Malware upload, oversized files | DB-STOR-*, UC-21 |
| R9 | **Standups / streaks / XP / badges** | Wrong gamification; duplicate standups | UNIT-BADGE-*, UC-32–35 |
| R10 | **Reports / CSV** | Wrong client-facing numbers | UNIT-RPT-*, UC-44–45 |
| R11 | **Notifications (Phase 6 deferred)** | Rows may still write; delivery N/A until resumed | UC-47–50 marked deferred |
| R12 | **A11y / perf / PWA** | Unusable or unshippable | NF-* |

---

## Spec vs product (known deltas from DECISIONS.md)

These are **not bugs** if DECISIONS records them; tests must assert *decided* behaviour, not the raw PROMPT wish-list where they conflict.

| Topic | Decision |
|---|---|
| Phase 6 (bell, Resend, WhatsApp, crons, PWA) | **Deferred** — mock/skip delivery UCs; still test that mention/nudge/badge **write** `notifications` rows where code does |
| Auto-rollover cron (UC-29) | Setting stored; **no cron** — E2E for cron is N/A or unit the handler if/when added |
| Client calendar PNG (UC-42) | **Print/PDF only** |
| Standup replies (UC-33) | **Reactions only**, no replies |
| Emoji in UI | **Lucide / reaction keys**, not emoji glyphs in chrome |
| Open-mode RLS | **Dropped** after auth migration |
| Profile PK | `auth_user_id` bridge; new users `id = auth.uid()` |
| Test login | Only `NODE_ENV=test` |

---

## Traceability matrix (interim)

IDs: `UNIT-*` Vitest · `DB-*` pgTAP/client · `SMK-*` smoke · `E2E-*` / `UC-*` Playwright · `RT-*` multi-user · `NF-*` non-functional.

### Access & onboarding
| ID | Behaviour | Tests planned | Notes |
|---|---|---|---|
| UC-01 | First user → workspace → onboarding → My Day | SMK-AUTH-01, E2E-UC-01 | Needs local DB + test login |
| UC-02 | Invited user joins | E2E-UC-02 | |
| UC-03 | Outsider blocked + no API data | SMK-AUTH-02, DB-RLS-OUT, E2E-UC-03 | R1 |
| UC-04 | Invite → revoke → blocked | E2E-UC-04 | |
| UC-05 | Deactivate member | E2E-UC-05 | |
| UC-06 | Profile status realtime | E2E-UC-06 📱, RT-PROF-01 | |
| UNIT-AUTH-01.. | `safeNextPath`, `checkAccess`, test-login gate | **Exists** | Expand in Phase 2 |

### Clients & projects
| ID | Behaviour | Tests |
|---|---|---|
| UC-07 | Client + project VEGA + 9 statuses | E2E-UC-07, UNIT-KEY-01 |
| UC-08 | Archive / restore client | E2E-UC-08 |
| UC-09 | Soft-delete project → trash → restore | E2E-UC-09, DB-SOFT-01 |

### Tasks & board
| ID | Behaviour | Tests |
|---|---|---|
| UC-10 | Quick-add keys VEGA-1, VEGA-2 | E2E-UC-10, UNIT-KEY-01, DB-CONC-01 |
| UC-11 | Full create via `C` | E2E-UC-11, SMK-TASK-01 |
| UC-12 | Drag to Published → confetti/XP | E2E-UC-12 📱 |
| UC-13 | Reorder survives reload | E2E-UC-13, UNIT-RANK-01 |
| UC-14 | WIP colours | E2E-UC-14, CMP-WIP-01 |
| UC-15 | Filters ↔ URL | E2E-UC-15, UNIT-FILT-01 |
| UC-16 | Swimlanes | E2E-UC-16 |
| UC-17 | Card menu + undo delete | E2E-UC-17 |
| UC-18 | Keyboard | E2E-UC-18, NF-A11Y-KB |
| UC-19 | Subtasks | E2E-UC-19 |
| UC-20 | Comment mention/react/edit | E2E-UC-20 |
| UC-21 | Attachments limits | E2E-UC-21 📱, DB-STOR-01 |
| UC-22 | Blocked-by | E2E-UC-22 |
| UC-23 | Activity tab | E2E-UC-23, DB-ACT-01 |

### Backlog & cycles
| ID | Behaviour | Tests |
|---|---|---|
| UC-24 | Bulk assign/move | E2E-UC-24 |
| UC-25 | Capacity bar | E2E-UC-25, UNIT-CAP-01 |
| UC-26 | One active cycle | E2E-UC-26, DB-UNIQ-CYCLE |
| UC-27 | Burndown | E2E-UC-27, UNIT-BURN-01 |
| UC-28 | Complete + rollover choices | E2E-UC-28 |
| UC-29 | Auto-rollover cron | **N/A (DECISIONS)** until cron exists |

### My Day / standups
| ID | Behaviour | Tests |
|---|---|---|
| UC-30 | My Day groups | E2E-UC-30 📱, UNIT-DUE-01 |
| UC-31 | Daily plan | E2E-UC-31 |
| UC-32 | Standup upsert | E2E-UC-32, DB-UNIQ-STANDUP |
| UC-33 | Reactions (no replies) | E2E-UC-33 |
| UC-34 | Nudge → notification row | E2E-UC-34 |
| UC-35 | Workday streak + badge | E2E-UC-35, UNIT-STREAK-01, DB-BADGE-01 |

### Time
| ID | Behaviour | Tests |
|---|---|---|
| UC-36–40 | Timer / timesheet / midnight | E2E-UC-36..40, UNIT-DUR-01, UNIT-TIME-01 |

### Calendar / reports / activity
| ID | Behaviour | Tests |
|---|---|---|
| UC-41 | Content calendar drag | E2E-UC-41 |
| UC-42 | Client export | E2E-UC-42 **print/PDF** (not PNG) |
| UC-43 | Team schedule | E2E-UC-43 |
| UC-44–45 | Reports + CSV | E2E-UC-44..45, UNIT-RPT-01 |
| UC-46 | Activity filters + append-only | E2E-UC-46, DB-ACT-APPEND |

### Notifications (Phase 6 deferred)
| ID | Behaviour | Tests |
|---|---|---|
| UC-47 | In-app notification centre | **Deferred** — assert row writes where implemented |
| UC-48–50 | Resend / WhatsApp | **Deferred** — MSW stubs when Phase 6 resumes |

### Settings / command palette
| ID | Behaviour | Tests |
|---|---|---|
| UC-51–54 | Workflow, toggles, trash, export | E2E-UC-51..54 |
| UC-55 | ⌘K | E2E-UC-55, SMK-CMD-01 |

### Auth / profile (from AUTH.md, not in UC list above)
| ID | Behaviour | Tests |
|---|---|---|
| UC-AUTH-07 | 3-step onboarding resume | E2E-ONB-01 |
| UC-AUTH-08 | Profile edit / avatar / download / delete | E2E-PROF-01 |
| UC-AUTH-09 | Sensitive fields hidden from teammates | DB-PROF-PRIV, E2E-PROF-02 |

### Cross-cutting DB / NF
| ID | Behaviour | Tests |
|---|---|---|
| DB-RLS-ALL | Every `public` table has RLS on | DB meta test |
| DB-RLS-* | Member CRUD / outsider denied per table | Phase 3 |
| NF-A11Y-* | axe 0 serious/critical | Phase 6 |
| NF-PERF-* | Lighthouse ≥90; 500-task board | Phase 6 |
| NF-SEC-BUNDLE | No secrets in client | **Exists** as `check:bundle` |
| RT-* | Multi-user board/presence | Phase 5 |

---

## Use-case catalogue (Section 6 + additions)

**Included:** UC-01 … UC-55 as listed in the QA prompt.

**Additions**
- UC-AUTH-07 Onboarding resume mid-flow  
- UC-AUTH-08 Own profile edit / avatar / download / delete  
- UC-AUTH-09 Teammate profile has no phone/email prefs  
- UC-AUTH-10 Sign out of all devices  
- UC-56 Soft-deleted account shows as “Former member” in history  
- UC-57 Deep link while signed out → login → return (`?next=`)  
- UC-58 In-app browser banner on login (manual / E2E with UA override)

**Deferred / N/A until product resumes**
- UC-29 cron rollover  
- UC-42 PNG (print/PDF only)  
- UC-47 inbox UI; UC-48–50 delivery channels  
- PWA install/offline (Phase 6 deferred)

---

## Phase execution order (after approval)

0. **This checkpoint** — plan + baseline ← *you are here*  
1. Tooling + smoke (@smoke &lt; 3 min) — **requires local Supabase**  
2. Unit/component ≥85% `/lib`  
3. DB / RLS / triggers (pgTAP + signed-in clients) — checkpoint  
4. E2E use cases (Playwright)  
5. Multi-user realtime  
6. Non-functional (a11y, perf, security) — checkpoint  
7. Exploratory sweep  
8. CI + 3× full runs + `TEST_REPORT.md`

### Bug process
`BUGS.md` (template from QA prompt). Fix order S1→S2→S3→S4. Every fix ships a regression test.

---

## Needs Varun’s decision (before Phase 1)

1. **Local Supabase:** Docker + Supabase CLI are not installed; `.env.local` points at **hosted** `*.supabase.co`. Approve installing Docker Desktop + `supabase` CLI and using **only** `http://127.0.0.1:54321` for tests? (Recommended: yes.)
2. **PROMPT.md:** File is missing from the repo. Provide/restore it, or confirm interim sources (DECISIONS + AUTH + this catalogue) until then?
3. **Phase 6 UCs:** Keep as deferred (recommended), or implement MSW stubs now for future delivery?

---

## How Phase 1 will start (once unblocked)

1. Guard: refuse any test run if Supabase URL host is not local.  
2. Install Vitest RTL, MSW, Playwright, axe, coverage, pgTAP config, fixtures A/B/C/O.  
3. Smoke suite + scripts: `test`, `test:unit`, `test:db`, `test:e2e`, `test:smoke`, `test:a11y`, `test:all`, `test:ci`.  
4. Fix every smoke failure before Phase 2.
