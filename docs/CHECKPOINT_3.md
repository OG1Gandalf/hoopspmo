# Checkpoint 3 — Per-project columns UI

**Status:** Complete (member screenshots captured; owner/admin editor needs an owner session)

## Shipped

### Create project (owners)
- `components/projects/project-setup-dialog.tsx` — 3-step popup (details → template → edit columns)
- RPC `create_project_with_columns` (migration `20261208130000_…`) skips auto-seed via `hoops.skip_board_seed`
- Optional “save as template” on create
- Non-owners: New project disabled (`projects-page`)

### Column editor
- `components/columns/column-editor.tsx` — dnd-kit reorder, Alt+arrows, validation, delete/move dialog
- Shared draft helpers: `lib/board/column-draft.ts` (+ unit tests)

### Board chrome
- Admin: **Edit columns** sheet (`edit-columns-sheet.tsx`)
- Member: **Columns locked** note, no edit controls
- Command palette: **Edit columns** (admins on a project route) → sheet or settings

### Project settings
- `/projects/[id]/settings` — tabs: Columns | Project admins
- Owners manage admins; members see read-only admin list

### Workspace templates (owners)
- Settings → **Board templates**: list/create/edit/duplicate/delete, set default
- Toggle `only_owners_edit_columns`
- Hidden for non-owners (session under test was a **member** of VDS DigiTech)

## Verification

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass |
| `vitest` `column-draft` + `columns` | 10/10 pass |
| All-projects board | Category buckets (To Do / In Progress / Review / Done) |
| Project board (member) | Per-project columns + Columns locked |
| Project settings (member) | Locked columns copy; admins list shows Priya Nair |

## Screenshots

Saved under `docs/cp3-screenshots/`:

1. `01-all-projects-category-board.png` — category board + project switcher  
2. `02-project-board-member-locked.png` — Vega board, member chrome  
3. `03-project-settings-columns-locked.png` — Columns tab locked  
4. `04-project-settings-admins-member.png` — Project admins (read-only)  
5. `05-project-board-phone.png` — phone-width board  

**Not captured this run:** owner create-project wizard, Edit columns sheet, Settings → Templates — current browser session is a workspace **member** (New project disabled; Templates section gated). Sign in as a workspace owner (or promote the real account on VDS DigiTech) to screenshot those.

## Note for CP4

- VDS DigiTech currently has seed user `priya@example.com` as the only `owner`; real accounts are `member`. That blocks create-project / templates in prod until ownership is fixed.
- CP4 still owns: category polish across reports/calendar/notifications, PROMPT.md / README / DECISIONS updates, full suite green ×3.
