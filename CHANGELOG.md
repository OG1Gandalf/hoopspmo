# Changelog

## Auth Checkpoint 4: Security + go-live

### Added
- Migration `20261205170000_auth_security.sql`: revoke teammate SELECT on email/phone/notification_prefs; `get_my_private_profile()`; `anonymise_profile()`.
- Not-invited email via HttpOnly cookie (no PII in URL).
- Test-only `POST /api/test/login` (404 unless `NODE_ENV=test`) + unit proof.
- Extra unit tests (access edge cases, profile sanitise).
- `SECURITY.md`, `GO_LIVE.md` (manual Google script + go-live checklist), `TESTING.md`.
- `npm run check:bundle` scans client output for service-role leakage.

### Deferred
- Full Playwright suite (needs local Supabase/Docker). Manual script covers real Google.

## Auth Checkpoint 3: Onboarding + Profile + legal drafts

### Added
- 3-step onboarding (`Is this you?` → role/status/WhatsApp → house rules + terms) with progress dots, resume via `onboarding_step`, confetti on finish.
- `/profile`: avatar upload (square crop 256) / revert to Google, edit form (RHF+zod), stats + badges, notification prefs matrix, sign out / all devices, download JSON, delete account (typed DELETE → soft-delete + admin auth delete).
- Teammate profile shows bio + member since (no private fields).
- Expanded draft `/privacy` and `/terms`; DECISIONS note for DPDP review.

### Not yet (Checkpoint 4)
- Security checklist verification, RLS/unit coverage for profile/delete, Playwright + manual Google go-live script.

## Auth Checkpoint 2: Google sign-in + session gate

### Added
- Migration `20261205160000_auth_google.sql`: profile auth columns, `handle_new_user` / sign-in refresh, `admit_user_to_workspace`, drop `open_mode_*` policies, `public_profiles` view, avatars bucket.
- `@supabase/ssr` cookie clients, middleware session refresh + route protection, `/login` `/not-invited` `/onboarding` `/auth/callback`, privacy/terms drafts.
- Access rules (`checkAccess`), invite/open/admin admit, identity from session (no localStorage picker).
- Vitest for `safeNextPath` + `checkAccess`. Security headers (CSP, frame deny) in `next.config.ts`.

## Phase 6: deferred

Skipped (owner request). Would have been in-app notification center, Resend, WhatsApp, crons and PWA. Paid/business APIs were the blocker. `notifications` rows keep being written for mentions, nudges and badges.

## Phase 5: Calendar, Reports, Activity, Team, Settings, gamification

### Added
- Migration `20261205150000_phase5_xp_and_badges.sql`: +5 XP per standup, +2 per time log, +25 on cycle goal (RPC), badge award helper and triggers (First Blood, Reel Machine, Night Owl, Early Bird, streaks, Team Player, Approval Ace, Zero Overdue). Also fixes `award_task_xp` so it fires when `completed_at` is set by the before-trigger (column-list triggers never saw it).
- Badge watcher modal, optional WebAudio chimes, plan-complete confetti, workday streaks (weekends don't break them).
- Calendar: Content (month/week, drag publish date, filters, client-view print) and Team schedule (week × people, add plan block).
- Reports: Recharts overview + charts, CSV per card, printable `/reports/weekly`.
- Activity: workspace feed with filters, search, day groups, CSV, pagination.
- Team: member cards, weekly leaderboard, invites, deactivate/reactivate, `/team/[id]` profile.
- Settings: workspace prefs, workflow columns (drag), labels, enabled task types, trash restore (30 days), JSON+CSV export.
- Recharts dependency.

### Not yet
- Notification inbox, email (Resend) and WhatsApp (Phase 6 — ask before paid services).
- Task description templates editor (deferred; templates still ship from code).
- Client-view PNG export (print/PDF only).
- Auto-rollover cron (setting is stored; rollover stays manual).

## Phase 4: My Day extras, Standups, Time

### Added
- My Day: inline standup form (Yesterday / Today / Blockers + mood chips), daily plan with drag-and-drop, optional time blocks, check-off, pull-from-my-tasks, custom items, play/stop timer on linked tasks.
- Standups page: date picker, team feed, icon reactions, who-hasn't-posted + Nudge, last-14 history per person. Consecutive-day streak on first post of the day.
- Time: one active timer per person in the top bar (survives refresh), 4-hour keep-or-trim prompt, weekly timesheet grid with person switcher and CSV, Time tab on the task drawer/page (timer + manual logs).
- Realtime invalidation for `standups` and `active_timers`.

### Not yet
- 10:00 IST standup reminder cron (Phase 6).
- Notification inbox for nudges (Phase 6); the row is written now.

## Phase 3: Backlog & Weekly Cycles

### Added
- Backlog: fractional `backlog_rank` drag-and-drop, group by project/client, inline title/assignee/priority/estimate/due, multi-select bulk actions (move to cycle, assign, priority, label, delete), cycle drop panel with a 40h-per-person capacity bar, dump-an-idea input.
- Weekly Cycle: create (auto-named), start (one active), complete with unfinished → next cycle (default) or backlog, remaining-task burndown, load per person, blocked list, celebration summary, history and velocity.
- Cycle reports saved on `workspaces.settings.cycle_reports` (no new table).

### Not yet
- Monday auto-rollover cron (deferred; complete the week by hand).
- Per-person weekly hours (everyone is 40h).

## Removed emoji

### Changed
- Every emoji in the UI, toasts, seed data and copy is gone. Task types and platforms use Lucide icons; comment reactions use icon buttons (`like`, `love`, and so on); empty states use icons too.
- Project emoji picker removed. The `emoji` columns stay in the database but are stored empty.
- Standup mood values are now `great` / `good` / `ok` / `tired` / `sick`.

## UI refresh: "ticket dashboard" look

### Changed
- New visual style inspired by the Dribbble "Ticket Booking Dashboard": cool grey canvas, white rounded cards, periwinkle accent, near-black primary buttons, one hot orange for urgent chips, small outlined meta chips.
- Sidebar and top bar replaced by one **top navigation**: logo, text tabs with an underline for the current page (plus a "More" menu), round white icon buttons for search, settings, notifications, theme and the person switcher. The phone layout keeps a bottom tab bar.
- Board: filters sit in one white panel, columns are soft grey panels, cards are white with a client-tinted type tile, a priority chip and outlined chips for due date, subtasks, comments and attachments.
- Default buttons are now dark ink; a `primary` (periwinkle) button variant is available.
- Dark mode retuned to the same neutral palette.

## Phase 2: Tasks & Board

### Added
- Clients and projects: create, edit, archive, delete (type DELETE to confirm), friendly duplicate-key error, key auto-suggestion.
- Kanban board (dnd-kit + Framer Motion): drag with mouse, touch or keyboard, optimistic moves with Undo, fractional ranks, WIP counts, swimlanes (assignee, client, priority, type), URL-saved filters, cycle selector, quick-add, card context menu, arrow-key navigation.
- Task drawer and full page `/task/KEY`: every property, labels, watchers, blockers, estimate, due date with urgency colours.
- Rich description (Tiptap) with autosave and per-type templates; subtasks with progress; comments with @mentions, reactions, edit/delete; attachments (upload, link cards, image thumbnails); Activity tab in plain English.
- Realtime sync and presence (who is viewing, typing indicator).
- Done celebration: confetti and XP (+10 once per task, awarded by a trigger).
- Command palette (`Ctrl/⌘+K`), `C` shortcut and floating new-task button.
- Migration `20261205130000_phase2_activity_and_xp.sql`: `activity_log.task_id`, actor header support, XP trigger.

### Fixed
- Command palette crashed when opened (cmdk items need a `<Command>` wrapper).
- Instagram handle was shown as `@@handle`.

### Not yet
- Realtime and presence were not verified against a live Supabase Realtime server in development; do the two-browser test in the README.

## Phase 1: Foundation (open MVP, no login)

### Added
- Next.js (App Router) + TypeScript strict + Tailwind v4 + shadcn/ui project.
- Design tokens: violet primary, warm-gray canvas, status-category colours, urgency colours, deep-navy dark mode, Plus Jakarta Sans, reduced-motion support.
- App shell: collapsible sidebar, top bar (search placeholder, bell, theme toggle, person switcher), mobile tab bar with "More".
- "Who are you?" person switcher (stored in the browser) as a stand-in for login.
- **My Day** screen with real data: greeting, streak, standup status, grouped tasks, cycle progress ring, hours this week, team pulse.
- Placeholder screens for Board, Backlog, Weekly Cycle, Calendar, Standups, Time, Reports, Team, Activity, Settings.
- Friendly setup screen (missing env / missing database), error page and 404.
- Supabase migrations: core schema, triggers (updated_at, task numbering, workspace inheritance, append-only activity log), RLS, private `attachments` bucket, realtime publication, badge definitions, temporary open-mode policies.
- `supabase/seed.sql`: 3 people, 2 clients, 2 projects, 8 tasks, 2 cycles, subtasks, a comment, time logs, standups.
- README, DECISIONS.
