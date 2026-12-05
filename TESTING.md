# Testing

## Database for tests (Option B — no Docker)

Use a **separate** free Supabase project. Never the app/prod project in `.env.local`.

Full steps: **[docs/TEST_SUPABASE.md](docs/TEST_SUPABASE.md)**

```bash
cp .env.test.example .env.test
# fill keys + HOOPS_USE_REMOTE_TEST_DB=1
node scripts/assert-test-supabase.mjs
npm run test:smoke
```

## Scripts

| Script | What |
|---|---|
| `npm test` / `test:unit` | Vitest unit + offline smoke gates |
| `npm run test:component` | RTL (jsdom) |
| `npm run test:db` | pgTAP (needs CLI linked to test project or local) |
| `npm run test:e2e` | Full Playwright |
| `npm run test:smoke` | Playwright `@smoke` |
| `npm run test:a11y` | Playwright `@a11y` |
| `npm run test:all` | unit + db + e2e |
| `npm run test:ci` | lint, typecheck, unit, db, build, bundle, smoke |

## Test login

`POST /api/test/login` — off in production; needs `HOOPS_ENABLE_TEST_LOGIN=1` under `next dev`.

## Personas

`tests/fixtures/users.ts` — A (admin), B, C (members), O (outsider).
