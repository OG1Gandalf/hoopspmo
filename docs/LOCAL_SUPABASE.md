# Local Supabase (optional)

Docker-based local stack is **optional**. The project uses a **dedicated remote test project** by default (Option B). See **[TEST_SUPABASE.md](./TEST_SUPABASE.md)**.

If you later install Docker:

```bash
npx supabase start
npx supabase status -o env
# put local URL/keys in .env.test and set HOOPS_USE_REMOTE_TEST_DB=0 (or omit it)
```
