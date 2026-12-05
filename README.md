# Hoops

Internal project-management app for a small digital marketing agency: Kanban boards, weekly cycles, daily standups, time tracking and reports, built around reels, posts, shoots and client approvals.

> **Status: Auth Checkpoint 4 complete.** Google sign-in, onboarding, profile, security checklist, and go-live script are in. See [SECURITY.md](SECURITY.md), [GO_LIVE.md](GO_LIVE.md), [TESTING.md](TESTING.md). Phase 6 (email/WhatsApp delivery) remains deferred.

## What works today

- App shell: top navigation (tabs, search, settings, notifications, person switcher), mobile bottom tab bar, light/dark mode. Styled after a clean "ticket dashboard" look (grey canvas, white cards, periwinkle accent).
- **My Day**: greeting, streak, inline standup (Yesterday / Today / Blockers + mood), today's plan (drag, time blocks, check off, pull from my tasks, play timer), my tasks (Overdue / Due today / This cycle / Later), active-cycle progress ring, hours logged this week, team pulse.
- **Board**: Kanban with drag-and-drop (mouse, touch, keyboard), swimlanes, URL-saved filters, cycle selector, WIP counts, quick-add, live updates and presence avatars.
- **Task drawer / page** (`?task=KEY`, `/task/KEY`): all properties, rich description with templates, subtasks, comments (mentions, reactions, edit/delete), attachments (upload + link cards), Activity tab.
- **Projects**: create, edit, archive and delete clients and projects.
- **Backlog**: ranked list of work that is not in a cycle, inline edits, multi-select bulk actions, drag into this week's cycle, capacity bar (40h per person), dump-an-idea box.
- **Weekly Cycle**: create / start / complete a week, goal, days left, remaining-task burndown, load per person, blocked list, celebration summary, cycle history and velocity. One active cycle at a time. Rollover is manual (no Monday cron).
- **Standups**: date picker, team feed with reactions, who hasn't posted + Nudge, last-14 history per person. Moods are Great / Good / OK / Tired / Sick (Lucide icons, no emoji).
- **Time**: one running timer per person (survives refresh, 4h keep-or-trim prompt), weekly timesheet grid, CSV export, manual hours, Time tab on each task.
- Done = confetti + XP (+5 standup, +2 time log, +25 cycle goal). Badges are awarded by database triggers; a modal pops when you unlock one. Sounds are optional (Settings).
- **Calendar**: Content (month/week by publish date, drag to reschedule, client/platform filters, client-view print) and Team schedule (week × people of plan blocks + due tasks).
- **Reports**: Recharts dashboard (workload, hours, throughput, velocity, cycle time, content output, overdue/blocked), CSV per card, printable weekly report.
- **Activity**: workspace feed, filters, search, day groups, CSV, load more.
- **Team**: member cards, weekly leaderboard, invites, deactivate/reactivate, profile (`/team/[id]`).
- **Settings**: workspace prefs, workflow columns, labels, task types, trash (30 days), JSON+CSV export.
- Notifications inbox, email/WhatsApp, PWA and the 10:00 IST standup reminder are **Phase 6 (deferred)** — skipped for now to avoid paid APIs; see [DECISIONS.md](DECISIONS.md).
- Full database schema, triggers, RLS and a small demo dataset (see below).

## Tech

Next.js (App Router, Cache Components) · TypeScript strict · Tailwind CSS v4 · shadcn/ui (Base UI) · lucide-react · Supabase (Postgres) · zod · date-fns.

## Setup

You need Node 20+, a free [Supabase](https://supabase.com) project, and a Google OAuth client (see [AUTH.md](AUTH.md) Checkpoint 1).

### 1. Create the Supabase project

1. supabase.com → **New project**. Save the database password.
2. **Project Settings → API**: copy the **Project URL**, **anon public** key, and **service_role** key (server-only — never ship it to the browser).
3. Enable **Google** under Authentication → Providers (client id/secret from Google Cloud). Add redirect URLs for your site + `/auth/callback`.

### 2. Create the database

Pick one:

**A. SQL Editor (no tools needed).** In the Supabase dashboard open **SQL Editor** and run these files **in order**, each as a new query:

1. `supabase/migrations/20261205120000_core_schema.sql`
2. `supabase/migrations/20261205120100_triggers.sql`
3. `supabase/migrations/20261205120200_rls.sql`
4. `supabase/migrations/20261205120300_open_mode.sql` (temporary; dropped by auth migration)
5. `supabase/migrations/20261205130000_phase2_activity_and_xp.sql` (**Phase 2**)
6. `supabase/migrations/20261205150000_phase5_xp_and_badges.sql` (**Phase 5** — XP rules + badge triggers)
7. `supabase/seed.sql` (demo data; run once)
8. `supabase/migrations/20261205160000_auth_google.sql` (**Auth** — Google profiles, admit RPC, drop open-mode)
9. `supabase/migrations/20261205170000_auth_security.sql` (**Auth** — hide sensitive profile columns, anonymise RPC)

Phase 3 and Phase 4 do **not** add migrations. Cycle reports are stored in `workspaces.settings`. Daily plans, standups, timers and time logs were already in the core schema. Do not re-run `SETUP_ONCE.sql` on a project that already has the schema.

If your project already ran through Phase 5 + seed, paste **#8** then **#9** into the SQL Editor now.

**B. Supabase CLI.**

```bash
brew install supabase/tap/supabase
supabase init              # only creates supabase/config.toml; keeps existing files
supabase login
supabase link --project-ref <your-project-ref>
supabase db push           # applies the migrations
# then run supabase/seed.sql in the SQL Editor
```

### 3. Configure and run

```bash
cp .env.example .env.local   # URL, anon, service_role, SITE_URL, AUTH_MODE, ADMIN_EMAILS
npm install
npm run dev                  # http://localhost:3000 → /login
npm test                     # auth unit tests
```

If the keys or tables are missing, the app shows a friendly setup screen that says what to do.

First sign-in: put your Google email in `ADMIN_EMAILS` (empty workspace) or add a `workspace_invites` row / set `AUTH_MODE=open`. Seed people use `@example.com` emails and will not match a real Google account unless you invite the real address.

### 4. Optional: regenerate database types

`lib/supabase/database.types.ts` is generated from the schema. After a new migration:

```bash
npx supabase gen types typescript --linked > lib/supabase/database.types.ts
```

## How to test Phase 5

1. Paste `supabase/migrations/20261205150000_phase5_xp_and_badges.sql` into the Supabase SQL Editor and run it (once). Without it, badges and the extra XP rules won't fire.
2. **Calendar** `/calendar`: Content tab shows chips by publish date. Drag **VEGA-5** from "No publish date" onto a day; reload — it stays. Client view + **Save as PDF** opens the print dialog. Team schedule shows plan blocks and due flags; click **+** on a cell to add a block.
3. **Reports** `/reports`: This week should show 1 completed (SKY-3), hours logged matching the timesheet, cycle progress, and VEGA-2 in overdue. Download a CSV from any card. **Weekly report** → Print.
4. **Activity** `/activity`: seed creates, calendar drags and time logs appear as sentences, grouped by day. Filter by person/action; **Load more** if needed; CSV.
5. **Team** `/team`: three cards, leaderboard (Priya shipped 1), invite form. Open a profile. Badges stay empty until the migration awards one (e.g. complete a first task after the migration for First Blood).
6. **Settings** `/settings`: rename the workspace, toggle sounds/leaderboard, reorder a workflow column, add a label, export JSON+CSV.

## How to test Phase 4

1. Open `/home`. Post **Daily standup** (Yesterday / Today / Blockers, pick a mood). The card switches to posted; a streak toast appears on a first post of the day. **Edit** still works.
2. **Today's plan**: **Pull from my tasks**, drag to reorder, set start/end times, tick an item done, add a custom block. Reload: the plan stays.
3. Press the timer on a plan row or a My-tasks row. The chip in the top bar counts up. Reload the page: it is still running. Stop it; a log is saved.
4. Open `/standups`. Switch dates. React to a teammate's post. **Nudge** someone who hasn't posted (writes a notification row; the bell UI is Phase 6). Open **Last 14** for another person.
5. Open `/time`. Hours from the timer show on today's cell. Edit a cell (`1h 30m` or `90`) and blur. **CSV** downloads the week. Switch person in the dropdown.
6. Open any task → **Time** tab: start/stop, add a manual row, delete your own log.

## How to test Phase 3

1. Open `/backlog`. Seeded ideas sit in the ranked list; this week's cycle is the panel at the top with a capacity bar (3 people × 40h).
2. Drag **Brochure design** (or another backlog row) onto the cycle panel. Reload: it stays in the cycle. Drag it back to the list.
3. Tick two rows → **Move to cycle** / **Assign** / **Priority**. Undo on the toast restores them.
4. Type an idea in **Dump an idea** and submit: it lands in the Ideas column of the first active project.
5. Open `/cycles`. The active week shows the goal, days left, progress, burndown and load per person.
6. **Complete cycle**. Leave the default "Next cycle". Unfinished tasks appear on the planned next week; a celebration dialog lists shipped / hours / top contributor.
7. History at the bottom of `/cycles` shows the completed week. Create a new cycle with **New cycle** (auto-named `Week N · dates`).
8. Confirm only one cycle can be active: with one running, **Start cycle** on a planned week is disabled.

## How to test Phase 2

1. **Board**: open `/board`. Drag a card to another column and reload: it stays. Press `Space` on a focused card to drag with the keyboard.
2. **Realtime (acceptance test)**: open the app in **two browsers** signed in as different invited accounts, and open the same board. Move a card in one; it moves in the other within a second. Both show presence avatars.
   - Needs Realtime enabled for the tables (the core migration adds them to the `supabase_realtime` publication).
3. **Activity**: open any task → **Activity** tab. Every change you made (status, assignee, due date, comments, attachments) is listed in plain English.
4. **Done**: drag a card into *Published / Done* (or click **Mark done**): confetti and "+10 XP". Doing it again on the same task gives no extra XP.
5. **Filters**: set Priority = High and Group by assignee; copy the URL into a new tab: same view.
6. **Quick-add**: on a single-project board, click **Add task** at the bottom of a column, type, Enter.
7. **New task**: press `C` anywhere, or the floating **+**.
8. **Command palette**: `Ctrl/⌘+K`, type part of a task title, Enter.
9. **Projects**: `/projects` → **New project**. Reusing a key like `SKY` shows a friendly error.
10. **Attachments**: upload an image to a task; it shows a thumbnail. Paste a Figma/Drive/YouTube link for a link card. (Needs the private `attachments` bucket from the core migration.)

## How to test Phase 1

1. Sign in at `/login`, finish the onboarding stub, land on **My Day**.
2. Top-right avatar shows your Google-linked profile (Sign out / Sign out of all devices).
3. Toggle dark mode (sun/moon icon).
4. Click through the top tabs — every screen from My Day through Settings is live (notifications inbox is still Phase 6).
5. Resize to phone width: a bottom tab bar appears with a **More** menu.
6. Database checks (SQL Editor):
   - `select * from activity_log order by created_at desc;` shows one row per seeded change.
   - Update a task's `status_id` and look at the new `moved` / `completed` row.
   - `update activity_log set action = 'x';` fails with "activity_log is append-only".

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (strict) |
| `npm test` | Vitest unit tests (auth helpers) |
| `npm run check:bundle` | After build: ensure service-role key isn’t in client JS |

## Database notes

- All schema changes live in `supabase/migrations/`; never edit the schema by hand.
- **Open mode** (`..._open_mode.sql`) was temporary for the MVP; `20261205160000_auth_google.sql` drops every `open_mode_*` policy so membership RLS applies.
- The activity log is written only by database triggers and can't be edited or deleted.
- Tasks get keys like `VEGA-12` from an atomic per-project counter.

## Project layout

```
app/(app)/…            screens inside the shell (home = My Day)
components/{ui,shell,home,identity,fun,board,task,editor,projects,command,backlog,cycles,standups,time,calendar,reports,activity,team,settings}
lib/board/             filters, swimlanes, ranks (pure functions)
lib/cycle.ts           naming, capacity, burndown, reports
lib/hooks/             data hooks, realtime, presence
lib/queries/           all Supabase reads, typed
lib/supabase/          client + database types
supabase/migrations/   SQL migrations
supabase/seed.sql      demo data
```
