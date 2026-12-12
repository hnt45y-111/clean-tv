-- لوحة IPTV: tables on the Supabase project «massar» (migration iptv_panel_tables).
-- Row level security is on with no policies: only the edge function `iptv` (service role) reads or writes them.
create table if not exists public.iptv_packages (
  id serial primary key,
  name text not null,
  kind text not null default 'free' check (kind in ('free','licensed')),
  note text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.iptv_channels (
  id serial primary key,
  name text not null,
  country text not null default '',
  cat text not null default 'ent',
  url text not null,
  tvg_id text not null default '',
  logo text not null default '',
  source text not null default 'official',
  enabled boolean not null default true,
  sort int not null default 0,
  ok boolean,
  last_check timestamptz,
  check_note text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.iptv_package_channels (
  package_id int not null references public.iptv_packages(id) on delete cascade,
  channel_id int not null references public.iptv_channels(id) on delete cascade,
  primary key (package_id, channel_id)
);
create index if not exists iptv_pc_channel_idx on public.iptv_package_channels (channel_id);
create table if not exists public.iptv_users (
  id serial primary key,
  username text not null unique,
  password text not null,
  plan text not null default 'paid' check (plan in ('trial','paid','free')),
  enabled boolean not null default true,
  expires_at timestamptz,
  max_conn int not null default 1,
  package_ids int[] not null default '{}',
  note text not null default '',
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  last_ip text
);
create table if not exists public.iptv_conn (
  id bigserial primary key,
  user_id int not null references public.iptv_users(id) on delete cascade,
  ip text not null default '',
  channel_id int,
  ua text not null default '',
  ts timestamptz not null default now()
);
create index if not exists iptv_conn_ts_idx on public.iptv_conn (ts);
create index if not exists iptv_conn_user_idx on public.iptv_conn (user_id, ts);
create table if not exists public.iptv_events (
  id bigserial primary key,
  ts timestamptz not null default now(),
  kind text not null,
  text text not null default ''
);
create index if not exists iptv_events_ts_idx on public.iptv_events (ts desc);
create table if not exists public.iptv_login_fail (
  ip text not null,
  ts timestamptz not null default now()
);
create index if not exists iptv_login_fail_idx on public.iptv_login_fail (ip, ts);
alter table public.iptv_packages enable row level security;
alter table public.iptv_channels enable row level security;
alter table public.iptv_package_channels enable row level security;
alter table public.iptv_users enable row level security;
alter table public.iptv_conn enable row level security;
alter table public.iptv_events enable row level security;
alter table public.iptv_login_fail enable row level security;
