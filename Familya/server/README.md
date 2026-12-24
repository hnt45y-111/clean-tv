# Familya server

One Supabase Edge Function (`familya`) and its own tables (`familya_*`).

- `schema.sql` – tables. Row level security is on with no policies: only the function reads them.
- `schedule.sql` – hourly clean-up. Places are kept 7 days, reports 60 days, the log 30 days.
- `function.ts` – the function. It has its own accounts and tokens, so it is deployed with `verify_jwt = false`.
- `tests/` – run against a local PostgreSQL with `schema.sql` applied:
  `DB_URL=postgres://… deno test -A tests/server_test.ts`

The deployed function is one line that imports `function.ts` from a fixed commit of this repository.
No key is stored here: the function reads the ones Supabase gives it, and two secrets that the owner puts there by hand.

## Waking a sleeping phone

Without these two secrets everything works, but a phone that sleeps hears of an order only when it wakes up.

- `FAMILYA_FIREBASE` – the `google-services.json` of the Firebase project, with both apps in it (`com.familya.app` and `com.familya.kids`)
- `FAMILYA_FCM` – the JSON of a service account of the same project that may send messages

The apps get what they need of the first one with their state, so nothing about the project is built into them.

## A new version

The apps bring their new versions themselves. The files lie in the private bucket `familya`; a phone of a family gets a link that works for an hour.

1. Once: `familya_settings` gets the row `release_key` with `{"hash": sha256("release:" + key)}`. The key itself is kept outside of this repository.
2. `POST …/familya/release` with the header `x-token: <key>` and `{"file": "kids-<code>.apk"}` answers with a link; the file goes there with `PUT`. The same for `app-<code>.apk`.
3. The row `release` then names both: `{"app": {"code", "name", "file", "size", "sha"}, "kids": {…}}` (`sha`: SHA-256 of the file). From that moment the supervisors see the new version.
