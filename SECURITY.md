# Security checklist (Auth Checkpoint 4)

Verified against AUTH.md §9. Re-check after major auth changes.

| Item | Status | Notes |
|---|---|---|
| PKCE + server `exchangeCodeForSession`; cookies via `@supabase/ssr` | Done | Middleware refreshes session; decisions use `getUser()` |
| `next` open-redirect rejected | Done | `safeNextPath` + unit tests |
| Server actions re-check user | Done | `requireAuthedProfile()` → `getUser()` |
| RLS on profiles / members / invites / avatars | Done | Membership RLS; open-mode dropped in auth migration |
| Sensitive profile fields hidden from teammates | Done | Column revoke + `get_my_private_profile()` (migration `20261205170000_auth_security.sql`) |
| Invite check in DB | Done | `admit_user_to_workspace` + membership RLS |
| Service-role never in browser | Done | `server-only` imports; `npm run check:bundle` after build |
| Security headers | Done | CSP, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy in `next.config.ts` |
| Rate limit profile/avatar updates | Done | 30/min per user (in-process; fine for small team) |
| Zod + sanitise name/bio | Done | `lib/profile/schema.ts` on client + server |
| No PII in URLs / browser errors | Done | Not-invited email via HttpOnly cookie; login errors are codes |
| Test-only login off in production | Done | `/api/test/login` → 404 unless `NODE_ENV===test`; unit tests |

## Apply migrations (SQL Editor)

If Phase 5 + auth Google are already applied, also run:

1. `supabase/migrations/20261205160000_auth_google.sql` (if not yet)
2. `supabase/migrations/20261205170000_auth_security.sql`

## Bundle check

```bash
npm run build
npm run check:bundle
```
