# Test Supabase (no Docker) — Option B

Tests use a **separate free Supabase project**. They refuse to run if `.env.test` points at the same host as `.env.local` (your app).

## 1. Create the test project

1. [supabase.com](https://supabase.com) → **New project**
2. Name it clearly, e.g. `hoops-test` (not your production name)
3. Region: same as prod is fine
4. Save the database password somewhere safe (tests use the API keys, not the DB password)

## 2. Copy API keys into `.env.test`

1. Project Settings → **API**
2. Copy **Project URL**, **anon public**, **service_role** (secret)
3. From the repo:

```bash
cp .env.test.example .env.test
```

4. Fill in:

```bash
HOOPS_USE_REMOTE_TEST_DB=1
HOOPS_TEST_SUPABASE_REF=<project-ref>          # subdomain before .supabase.co
HOOPS_ENABLE_TEST_LOGIN=1
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
ADMIN_EMAILS=alice@hoops.test
AUTH_MODE=invite_only
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100
```

5. Confirm the host is **different** from `.env.local`.

## 3. Apply schema (SQL Editor)

In the **test** project SQL Editor, run migrations **in order** (same as README), ending with:

- `20261205160000_auth_google.sql`
- `20261205170000_auth_security.sql`

Then optionally `supabase/seed.sql` (demo data) — fixtures also create users A/B/C via the admin API.

Enable **Google** provider only if you need real Google E2E; smoke uses `/api/test/login` and does not need Google.

## 4. Auth URL config (test project)

Authentication → URL configuration:

- Site URL: `http://127.0.0.1:3100`
- Redirect: `http://127.0.0.1:3100/auth/callback`

## 5. Verify

```bash
node scripts/assert-test-supabase.mjs   # should print OK — remote test
npm run test:smoke
```

## Safety

| File | Purpose |
|---|---|
| `.env.local` | Your real/app project — **never** used by `test:smoke` / `test:e2e` / `test:db` |
| `.env.test` | Test project only — gitignored |

The guard fails if both files share the same Supabase hostname.
