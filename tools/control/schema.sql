-- وسيط التحكم عن بعد (موبايل ← سوبابيز ← شاشة). Applied to the Supabase project «massar».
-- RLS on, no policies: only the edge function `control` (service role) reads or writes these tables.
create table if not exists public.ctrl_devices (
  code text primary key,
  token_hash text not null,
  name text not null default '',
  kind text not null check (kind in ('phone','tv')),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
-- a phone may control only the screens it was paired with (by the PIN shown on the screen)
create table if not exists public.ctrl_links (
  phone text not null references public.ctrl_devices(code) on delete cascade,
  screen text not null references public.ctrl_devices(code) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (phone, screen)
);
create table if not exists public.ctrl_pins (
  pin text primary key,
  screen text not null references public.ctrl_devices(code) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists public.ctrl_cmds (
  id uuid primary key default gen_random_uuid(),
  from_code text not null references public.ctrl_devices(code) on delete cascade,
  to_code text not null references public.ctrl_devices(code) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  delivered_at timestamptz,
  done_at timestamptz,
  result jsonb
);
create index if not exists ctrl_cmds_to_idx on public.ctrl_cmds (to_code, created_at);
create table if not exists public.ctrl_fail (
  code text not null,
  ts timestamptz not null default now()
);
create index if not exists ctrl_fail_idx on public.ctrl_fail (code, ts);
alter table public.ctrl_devices enable row level security;
alter table public.ctrl_links enable row level security;
alter table public.ctrl_pins enable row level security;
alter table public.ctrl_cmds enable row level security;
alter table public.ctrl_fail enable row level security;
