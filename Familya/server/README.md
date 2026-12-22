# Familya server

One Supabase Edge Function (`familya`) and its own tables (`familya_*`).

- `schema.sql` – tables. Row level security is on with no policies: only the function reads them.
- `schedule.sql` – hourly clean-up. Places are kept 7 days, reports 60 days, the log 30 days.
- `function.ts` – the function. It has its own accounts and tokens, so it is deployed with `verify_jwt = false`.
- `tests/` – run against a local PostgreSQL with `schema.sql` applied:
  `DB_URL=postgres://… deno test -A tests/server_test.ts`

The deployed function is one line that imports `function.ts` from a fixed commit of this repository.
No key is stored here: the function reads the ones Supabase gives it.
