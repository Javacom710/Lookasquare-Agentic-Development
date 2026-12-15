-- 0001 — baseline. Proves the migration pipeline; business tables arrive in T02/T03.
create extension if not exists pgcrypto;

create table if not exists public.swarm_meta (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

-- RLS on with no policies: no client role can read or write this table.
alter table public.swarm_meta enable row level security;

insert into public.swarm_meta (key, value)
values ('schema', '0001-baseline')
on conflict (key) do update set value = excluded.value, updated_at = now();
