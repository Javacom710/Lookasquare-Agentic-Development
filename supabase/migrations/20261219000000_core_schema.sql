-- 0004 — T03 core schema (SPEC-01 §2-A items 3 to 8 and 12, §3 core tables, T6/T14).
-- Agent registry, tool registry, approval queue, append-only event log, usage, caps,
-- and the Loop Template records (loop_runs, feedback, outcomes). Every row carries
-- org_id; rows that point at another org-scoped row use a composite foreign key so a
-- row can never reference another org's data. Clients only read their own org; agent,
-- tool, approval-decision and event writes go through server code (service_role).

-- Composite keys for rows that point at operators.
alter table public.operators add constraint operators_org_id_id_key unique (org_id, id);

-- ---------------------------------------------------------------- approvals
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  kind text not null check (kind in
    ('agent_activation', 'agent_version', 'bulk_edit', 'soft_delete', 'contact_merge')),
  payload jsonb not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'expired')),
  requested_by text not null check (btrim(requested_by) <> ''),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_by uuid,
  decided_at timestamptz,
  unique (org_id, id),
  check (expires_at = created_at + interval '24 hours'),
  check ((status in ('approved', 'rejected')) = (decided_by is not null and decided_at is not null)),
  foreign key (org_id, decided_by) references public.operators (org_id, id)
);

create index approvals_pending_idx on public.approvals (org_id, expires_at) where status = 'pending';

create function swarm_private.agent_version_hash(
  mandate text, allowed_tools text[], model text, caps jsonb, prompt_version text)
returns text
language sql
immutable
set search_path = ''
as $$
  select md5(jsonb_build_object(
    'mandate', mandate, 'allowed_tools', to_jsonb(allowed_tools), 'model', model,
    'caps', caps, 'prompt_version', prompt_version)::text)
$$;

-- Server code (service_role) inserts agent approvals and promotes versions; both
-- triggers call this helper, so that role needs the schema and the function.
revoke all on function swarm_private.agent_version_hash(text, text[], text, jsonb, text) from public;
grant usage on schema swarm_private to service_role;
grant execute on function swarm_private.agent_version_hash(text, text[], text, jsonb, text) to service_role;

create function swarm_private.approvals_on_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Every approval starts pending, so a decision always passes the update guard below.
  if new.status <> 'pending' or new.decided_by is not null or new.decided_at is not null then
    raise exception 'a new approval starts as pending, undecided' using errcode = '42501';
  end if;
  -- An agent approval names one draft version and records the hash of the content the
  -- Founder is shown, so a later edit to that draft voids the approval.
  if new.kind in ('agent_activation', 'agent_version') then
    select jsonb_set(new.payload, '{content_hash}', to_jsonb(swarm_private.agent_version_hash(
             v.mandate, v.allowed_tools, v.model, v.caps, v.prompt_version)))
      into new.payload
    from public.agent_versions v
    where v.id::text = new.payload ->> 'agent_version_id' and v.org_id = new.org_id
      and v.status = 'draft';
    if new.payload ->> 'content_hash' is null then
      raise exception 'an agent approval must name a draft version of the same org'
        using errcode = '42501';
    end if;
  end if;
  new.expires_at := new.created_at + interval '24 hours';
  return new;
end
$$;

create trigger approvals_on_insert
before insert on public.approvals
for each row execute function swarm_private.approvals_on_insert();

-- Decisions: only pending rows change; only a founder of the same org approves or
-- rejects; an approval past its 24 h window can only become 'expired' (= rejected).
create function swarm_private.approvals_guard_decision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.org_id <> old.org_id or new.kind <> old.kind
     or new.payload <> old.payload or new.requested_by <> old.requested_by
     or new.created_at <> old.created_at or new.expires_at <> old.expires_at then
    raise exception 'approval % is immutable except for its decision', old.id
      using errcode = '42501';
  end if;
  if old.status <> 'pending' then
    raise exception 'approval % is already %', old.id, old.status using errcode = '42501';
  end if;
  if new.status = 'expired' then
    if now() < old.expires_at then
      raise exception 'approval % has not expired yet', old.id using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status in ('approved', 'rejected') then
    if now() >= old.expires_at then
      raise exception 'approval % expired at %', old.id, old.expires_at using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.operators o
      where o.id = new.decided_by and o.org_id = old.org_id and o.role = 'founder'
    ) then
      raise exception 'only a founder of org % may decide approval %', old.org_id, old.id
        using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger approvals_guard_decision
before update on public.approvals
for each row execute function swarm_private.approvals_guard_decision();

-- ---------------------------------------------------------------- tools
create table public.tools (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  name text not null check (btrim(name) <> ''),
  access text not null check (access in ('read', 'write')),
  tables text[] not null default '{}',
  needs_approval boolean not null default false,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, name)
);

-- ---------------------------------------------------------------- agents
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, name)
);

create table public.agent_versions (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null,
  agent_id uuid not null,
  version integer not null check (version > 0),
  mandate text not null check (btrim(mandate) <> ''),
  allowed_tools text[] not null default '{}',
  model text not null check (btrim(model) <> ''),
  caps jsonb not null default '{}',
  prompt_version text not null check (btrim(prompt_version) <> ''),
  status text not null default 'draft' check (status in ('draft', 'approved', 'active', 'paused')),
  approval_id uuid,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique (agent_id, version),
  check (status = 'draft' or approval_id is not null),
  foreign key (org_id, agent_id) references public.agents (org_id, id),
  foreign key (org_id, approval_id) references public.approvals (org_id, id)
);

-- At most one active version per agent.
create unique index agent_versions_one_active on public.agent_versions (agent_id) where status = 'active';

-- New versions start as drafts. Past 'draft' a version's content is frozen (a change
-- means a new draft version, T10), and leaving 'draft' needs an approved Founder
-- approval of kind agent_activation or agent_version for the same org whose payload
-- names this exact version ({"agent_version_id": "..."}) and whose recorded content hash
-- still matches the version's content (D1-031).
create function swarm_private.agent_versions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'a new agent version starts as draft' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.id <> old.id or new.org_id <> old.org_id or new.agent_id <> old.agent_id
     or new.version <> old.version or new.created_at <> old.created_at then
    raise exception 'agent version identity is immutable' using errcode = '42501';
  end if;

  if old.status <> 'draft' and (
       new.mandate <> old.mandate or new.allowed_tools <> old.allowed_tools
       or new.model <> old.model or new.caps <> old.caps
       or new.prompt_version <> old.prompt_version
       or new.approval_id is distinct from old.approval_id) then
    raise exception 'agent version % is %; changes need a new draft version', old.id, old.status
      using errcode = '42501';
  end if;

  if new.status <> old.status then
    if not ((old.status = 'draft' and new.status = 'approved')
         or (old.status = 'approved' and new.status = 'active')
         or (old.status = 'active' and new.status = 'paused')
         or (old.status = 'paused' and new.status = 'active')) then
      raise exception 'agent version cannot move from % to %', old.status, new.status
        using errcode = '42501';
    end if;
    if old.status = 'draft' and not exists (
      select 1 from public.approvals a
      where a.id = new.approval_id and a.org_id = new.org_id and a.status = 'approved'
        and a.kind in ('agent_activation', 'agent_version')
        and a.payload ->> 'agent_version_id' = new.id::text
        and a.payload ->> 'content_hash' = swarm_private.agent_version_hash(
              new.mandate, new.allowed_tools, new.model, new.caps, new.prompt_version)
    ) then
      raise exception 'agent version % needs an approved Founder approval', old.id
        using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger agent_versions_guard
before insert or update on public.agent_versions
for each row execute function swarm_private.agent_versions_guard();

-- ---------------------------------------------------------------- loop records
create table public.loop_runs (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null,
  agent_version_id uuid not null,
  input_refs jsonb not null default '[]',
  stage smallint not null default 1 check (stage between 1 and 13),
  status text not null default 'running'
    check (status in ('running', 'waiting_review', 'done', 'stopped', 'failed')),
  rounds_used smallint not null default 0 check (rounds_used between 0 and 3),
  cost_inr numeric(12, 4) not null default 0 check (cost_inr >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, agent_version_id) references public.agent_versions (org_id, id)
);

create trigger set_updated_at
before update on public.loop_runs
for each row execute function swarm_private.set_updated_at();

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null,
  loop_run_id uuid not null,
  stage smallint not null check (stage between 1 and 13),
  before jsonb,
  after jsonb,
  comment text,
  given_by uuid not null,
  created_at timestamptz not null default now(),
  check (before is not null or after is not null or comment is not null),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id),
  foreign key (org_id, given_by) references public.operators (org_id, id)
);

create table public.outcomes (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null,
  loop_run_id uuid,
  metric text not null check (btrim(metric) <> ''),
  value numeric not null,
  source text not null check (btrim(source) <> ''),
  measured_on date not null,
  created_at timestamptz not null default now(),
  foreign key (org_id) references public.orgs (org_id),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id)
);

-- ---------------------------------------------------------------- events (append-only)
create table public.events (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  occurred_at timestamptz not null default now(),
  actor_kind text not null check (actor_kind in ('human', 'agent', 'system')),
  actor text not null check (btrim(actor) <> ''),
  tool text,
  input_ref text,
  result text not null check (btrim(result) <> ''),
  model text,
  prompt_version text,
  tokens_in integer check (tokens_in >= 0),
  tokens_out integer check (tokens_out >= 0),
  cost_inr numeric(12, 4) check (cost_inr >= 0),
  latency_ms integer check (latency_ms >= 0),
  idempotency_key text not null check (btrim(idempotency_key) <> ''),
  loop_run_id uuid,
  unique (org_id, id),
  unique (org_id, idempotency_key),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id)
);

create function swarm_private.events_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'events is append-only: % is not allowed', tg_op using errcode = '42501';
end
$$;

create trigger events_no_update_delete
before update or delete on public.events
for each row execute function swarm_private.events_append_only();

create trigger events_no_truncate
before truncate on public.events
for each statement execute function swarm_private.events_append_only();

-- ---------------------------------------------------------------- usage and caps
create table public.usage (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  event_id uuid,
  loop_run_id uuid,
  model text not null check (btrim(model) <> ''),
  tokens_in integer not null default 0 check (tokens_in >= 0),
  tokens_out integer not null default 0 check (tokens_out >= 0),
  cost_inr numeric(12, 4) not null default 0 check (cost_inr >= 0),
  latency_ms integer check (latency_ms >= 0),
  created_at timestamptz not null default now(),
  foreign key (org_id, event_id) references public.events (org_id, id),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id)
);

create index usage_org_month_idx on public.usage (org_id, created_at);

create table public.caps (
  org_id integer primary key references public.orgs (org_id),
  max_tokens_per_call integer not null check (max_tokens_per_call > 0),
  max_tool_calls_per_task smallint not null default 8 check (max_tool_calls_per_task between 1 and 8),
  max_retries_per_task smallint not null default 2 check (max_retries_per_task between 0 and 2),
  max_seconds_per_task smallint not null default 20 check (max_seconds_per_task between 1 and 20),
  daily_inr numeric(10, 2) not null check (daily_inr >= 0),
  monthly_inr numeric(10, 2) not null check (monthly_inr >= 0),
  updated_at timestamptz not null default now(),
  check (daily_inr <= monthly_inr)
);

create trigger set_updated_at
before update on public.caps
for each row execute function swarm_private.set_updated_at();

-- Org 1 (shop, DeepInfra): ₹500/month (SPEC-01 §5) with a ₹50/day stop so one bad day
-- can't use the month. Org 0 (demo, Gemini free tier): ₹0. Changes need the Founder.
insert into public.caps (org_id, max_tokens_per_call, daily_inr, monthly_inr) values
  (0, 2000, 0, 0),
  (1, 2000, 50, 500);

-- ---------------------------------------------------------------- soft delete (T14)
alter table public.contacts
  add column deleted_at timestamptz,
  add column deleted_by uuid,
  add column delete_approval_id uuid,
  add foreign key (org_id, deleted_by) references public.operators (org_id, id),
  add foreign key (org_id, delete_approval_id) references public.approvals (org_id, id),
  add check ((deleted_at is null) = (deleted_by is null) and (deleted_at is null) = (delete_approval_id is null));

alter table public.opportunities
  add column deleted_at timestamptz,
  add column deleted_by uuid,
  add column delete_approval_id uuid,
  add foreign key (org_id, deleted_by) references public.operators (org_id, id),
  add foreign key (org_id, delete_approval_id) references public.approvals (org_id, id),
  add check ((deleted_at is null) = (deleted_by is null) and (deleted_at is null) = (delete_approval_id is null));

-- Setting deleted_at needs an approved soft_delete approval whose payload names this
-- exact row ({"table": "...", "record_id": "..."}); once set it can't be changed back.
create function swarm_private.soft_delete_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.deleted_at is not null or new.deleted_by is not null or new.delete_approval_id is not null then
      raise exception 'a new % row starts undeleted', tg_table_name using errcode = '42501';
    end if;
    return new;
  end if;
  if old.deleted_at is not null and (
       new.deleted_at is distinct from old.deleted_at
       or new.deleted_by is distinct from old.deleted_by
       or new.delete_approval_id is distinct from old.delete_approval_id) then
    raise exception '% row % is already soft-deleted', tg_table_name, old.id using errcode = '42501';
  end if;
  if old.deleted_at is null and new.deleted_at is not null and not exists (
    select 1 from public.approvals a
    where a.id = new.delete_approval_id and a.org_id = new.org_id
      and a.kind = 'soft_delete' and a.status = 'approved'
      and a.payload ->> 'table' = tg_table_name
      and a.payload ->> 'record_id' = new.id::text
  ) then
    raise exception 'soft delete of % row % needs an approved soft_delete approval', tg_table_name, new.id
      using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger soft_delete_guard
before insert or update on public.contacts
for each row execute function swarm_private.soft_delete_guard();

create trigger soft_delete_guard
before insert or update on public.opportunities
for each row execute function swarm_private.soft_delete_guard();

-- Hard deletes (DELETE and TRUNCATE) are gone for every client and server role:
-- records are only soft-deleted.
revoke delete, truncate on public.contacts, public.opportunities from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------- grants and RLS
do $$
declare
  relation text;
begin
  foreach relation in array array[
    'approvals', 'tools', 'agents', 'agent_versions', 'loop_runs',
    'feedback', 'outcomes', 'events', 'usage', 'caps'
  ] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format(
      'create policy read_own_org on public.%I for select to authenticated
       using (org_id = (select swarm_private.current_org_id()))', relation);
  end loop;

  -- Server code writes these. No deletes: records stay for the audit trail.
  foreach relation in array array[
    'approvals', 'tools', 'agents', 'agent_versions', 'loop_runs',
    'feedback', 'outcomes', 'usage', 'caps'
  ] loop
    execute format('grant select, insert, update on public.%I to service_role', relation);
  end loop;
end
$$;

-- events: insert and read only, for every role (T14).
grant select, insert on public.events to service_role;

