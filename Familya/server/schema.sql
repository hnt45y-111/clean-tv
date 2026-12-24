-- Familya: family control. Every table starts with familya_ and is read only by the `familya` function:
-- row level security is on and there are no policies, so the public keys of the project see nothing.
create table if not exists public.familya_families (
  id uuid primary key default gen_random_uuid(),
  tz text not null default 'Asia/Baghdad',
  created_at timestamptz not null default now()
);

create table if not exists public.familya_admins (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.familya_families on delete cascade,
  email text not null unique,
  name text not null,
  pass_hash text not null,
  recovery_hash text not null,
  owner boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists familya_admins_family on public.familya_admins (family_id);

create table if not exists public.familya_children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.familya_families on delete cascade,
  name text not null,
  gender text not null check (gender in ('boy', 'girl')),
  policy jsonb not null,
  policy_v integer not null default 1,
  lock jsonb,
  want jsonb not null default '{}',
  secret text not null,
  status jsonb,
  status_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists familya_children_family on public.familya_children (family_id);

-- every signed-in phone: a supervisor's (admin_id) or a child's (child_id)
create table if not exists public.familya_devices (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.familya_families on delete cascade,
  admin_id uuid references public.familya_admins on delete cascade,
  child_id uuid unique references public.familya_children on delete cascade,
  token_hash text not null unique,
  topic text not null unique,
  model text,
  android text,
  app text,
  -- the name under which Firebase finds this phone
  push text,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  check ((admin_id is null) <> (child_id is null))
);
alter table public.familya_devices add column if not exists push text;
create index if not exists familya_devices_family on public.familya_devices (family_id);
create index if not exists familya_devices_admin on public.familya_devices (admin_id);

-- pairing codes for a child's phone and invitations for a second supervisor
create table if not exists public.familya_codes (
  code_hash text primary key,
  family_id uuid not null references public.familya_families on delete cascade,
  kind text not null check (kind in ('child', 'admin')),
  child_id uuid references public.familya_children on delete cascade,
  expires_at timestamptz not null
);
create index if not exists familya_codes_family on public.familya_codes (family_id);
create index if not exists familya_codes_child on public.familya_codes (child_id);

create table if not exists public.familya_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.familya_families on delete cascade,
  child_id uuid not null references public.familya_children on delete cascade,
  kind text not null check (kind in ('time', 'app')),
  minutes integer,
  pkg text,
  label text,
  note text,
  state text not null default 'wait' check (state in ('wait', 'ok', 'no')),
  answer_min integer,
  answered_by uuid references public.familya_admins on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists familya_requests_family on public.familya_requests (family_id, created_at desc);
create index if not exists familya_requests_child on public.familya_requests (child_id, created_at desc);
create index if not exists familya_requests_admin on public.familya_requests (answered_by);

-- extra minutes given by a supervisor
create table if not exists public.familya_grants (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.familya_children on delete cascade,
  minutes integer not null check (minutes between 1 and 600),
  at timestamptz not null default now()
);
create index if not exists familya_grants_child on public.familya_grants (child_id, at desc);

-- mode: ok = normal, no = blocked, always = open at any time and not counted, wait = new, needs an answer
create table if not exists public.familya_apps (
  child_id uuid not null references public.familya_children on delete cascade,
  pkg text not null,
  label text not null,
  icon text,
  mode text not null default 'ok' check (mode in ('ok', 'no', 'always', 'wait')),
  study boolean not null default false,
  added_at timestamptz not null default now(),
  gone boolean not null default false,
  primary key (child_id, pkg)
);

-- seconds per app per day; pkg = '' is the whole screen time of the day
create table if not exists public.familya_usage (
  child_id uuid not null references public.familya_children on delete cascade,
  day date not null,
  pkg text not null,
  sec integer not null,
  primary key (child_id, day, pkg)
);

create table if not exists public.familya_places (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.familya_children on delete cascade,
  at timestamptz not null,
  lat double precision not null,
  lon double precision not null,
  acc real
);
create index if not exists familya_places_child on public.familya_places (child_id, at desc);

create table if not exists public.familya_events (
  id bigint generated always as identity primary key,
  family_id uuid not null references public.familya_families on delete cascade,
  child_id uuid references public.familya_children on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  data jsonb not null default '{}'
);
create index if not exists familya_events_family on public.familya_events (family_id, id desc);
create index if not exists familya_events_child on public.familya_events (child_id);

-- failed sign-ins and wrong codes, to slow down guessing
create table if not exists public.familya_tries (
  id bigint generated always as identity primary key,
  who text not null,
  at timestamptz not null default now()
);
create index if not exists familya_tries_who on public.familya_tries (who, at desc);

-- release: the newest versions of both apps; release_key: the hash of the key that may put a new one into the bucket
create table if not exists public.familya_settings (
  key text primary key,
  value jsonb not null
);

do $$
declare t text;
begin
  foreach t in array array['families','admins','children','devices','codes','requests','grants','apps','usage','places','events','tries','settings'] loop
    execute format('alter table public.familya_%I enable row level security', t);
    execute format('revoke all on public.familya_%I from anon, authenticated', t);
  end loop;
end $$;

-- what is not needed any more is deleted: places after 7 days, reports after 60, the log after 30
create or replace function public.familya_purge() returns void
language sql
set search_path = ''
as $$
  delete from public.familya_places where at < now() - interval '7 days';
  delete from public.familya_usage where day < current_date - 60;
  delete from public.familya_events where at < now() - interval '30 days';
  delete from public.familya_requests where created_at < now() - interval '30 days';
  delete from public.familya_grants where at < now() - interval '3 days';
  delete from public.familya_codes where expires_at < now();
  delete from public.familya_tries where at < now() - interval '1 day';
$$;
revoke all on function public.familya_purge() from public, anon, authenticated;
