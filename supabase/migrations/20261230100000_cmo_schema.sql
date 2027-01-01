-- T17 — CMO records and database gates (SPEC-03 §§0, 3, 6).
-- This migration stores records and approvals. It makes no platform calls.

create table public.content_brief (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  request_id uuid not null default gen_random_uuid(),
  version integer not null check (version > 0),
  shop_name text not null check (btrim(shop_name) <> ''),
  area_served text,
  products jsonb not null default '[]' check (jsonb_typeof(products) = 'array'),
  price_bands jsonb not null default '[]' check (jsonb_typeof(price_bands) = 'array'),
  differentiators text[] not null default '{}',
  audience_types text[] not null default '{}',
  tone text,
  languages text[] not null default '{}',
  banned_claims text[] not null default '{}',
  platforms text[] not null default '{}',
  platform_handles jsonb not null default '{}' check (jsonb_typeof(platform_handles) = 'object'),
  public_phone text,
  map_link text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (org_id, request_id),
  unique (org_id, version),
  check ((status = 'published') = (published_at is not null))
);

-- A brief's latest published version is its highest published version number.
create index content_brief_published_idx on public.content_brief (org_id, version desc) where status = 'published';

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  request_id uuid not null default gen_random_uuid(),
  calendar_date date not null,
  platform text not null check (btrim(platform) <> ''),
  format text not null check (btrim(format) <> ''),
  topic text not null check (btrim(topic) <> ''),
  campaign_tag text,
  status text not null default 'planned'
    check (status in ('planned', 'drafted', 'reviewed', 'approved', 'published', 'measured', 'skipped', 'failed')),
  failure_reason text check (btrim(failure_reason) <> ''),
  shot_brief text,
  media_refs text[] not null default '{}',
  caption text,
  hashtags text[] not null default '{}',
  alt_text text,
  publish_at timestamptz,
  published_at timestamptz,
  post_link text check (btrim(post_link) <> ''),
  platform_post_id text check (btrim(platform_post_id) <> ''),
  publish_request_id uuid,
  approval_id uuid,
  approved_by uuid,
  approved_at timestamptz,
  content_revision bigint not null default 1 check (content_revision > 0),
  loop_run_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, request_id),
  unique (org_id, publish_request_id),
  foreign key (org_id, approval_id) references public.approvals (org_id, id),
  foreign key (org_id, approved_by) references public.operators (org_id, id),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id),
  check ((status in ('skipped', 'failed')) = (failure_reason is not null)),
  check (status not in ('approved', 'published', 'measured') or approval_id is not null),
  check ((approval_id is null and approved_by is null and approved_at is null)
    or (approval_id is not null and approved_by is not null and approved_at is not null)),
  check ((status in ('published', 'measured') and published_at is not null and publish_request_id is not null)
    or (status not in ('published', 'measured') and published_at is null and publish_request_id is null
        and post_link is null and platform_post_id is null))
);
create index content_items_calendar_idx on public.content_items (org_id, calendar_date, id);
create index content_items_to_publish_idx on public.content_items (org_id, publish_at) where status = 'approved';

create trigger set_updated_at before update on public.content_items
for each row execute function swarm_private.set_updated_at();

create table public.platform_connections (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  request_id uuid not null default gen_random_uuid(),
  platform text not null check (btrim(platform) <> ''),
  account_name text not null check (btrim(account_name) <> ''),
  secret_name text not null check (secret_name collate "C" ~ '^[A-Z][A-Z0-9_]*$'),
  status text not null check (btrim(status) <> ''),
  connected_at timestamptz,
  expires_at timestamptz,
  unique (org_id, request_id),
  unique (org_id, platform, account_name)
);

create table public.post_metrics (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null,
  request_id uuid not null default gen_random_uuid(),
  content_item_id uuid not null,
  measured_at timestamptz not null,
  reach bigint check (reach >= 0),
  saves bigint check (saves >= 0),
  shares bigint check (shares >= 0),
  profile_visits bigint check (profile_visits >= 0),
  messages bigint check (messages >= 0),
  source text not null check (source in ('platform', 'typed')),
  foreign key (org_id, content_item_id) references public.content_items (org_id, id),
  unique (org_id, request_id),
  unique (org_id, content_item_id, source, measured_at)
);

create table public.ad_proposals (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  request_id uuid not null default gen_random_uuid(),
  content_item_id uuid not null,
  objective text not null check (btrim(objective) <> ''),
  audience text not null check (btrim(audience) <> ''),
  daily_budget_inr numeric(12, 2) not null check (daily_budget_inr >= 0 and daily_budget_inr <> 'NaN'::numeric),
  days integer not null check (days > 0),
  total_inr numeric generated always as (daily_budget_inr * days) stored,
  expected jsonb not null check (
    jsonb_typeof(expected) = 'object'
    and jsonb_typeof(expected -> 'metric') = 'string'
    and coalesce(btrim(expected ->> 'metric'), '') <> ''
    and coalesce(expected ->> 'basis', '') in ('verified', 'estimate', 'unknown')
    and (jsonb_typeof(expected -> 'value') = 'number'
      or (expected ->> 'basis' = 'unknown' and expected -> 'value' = 'null'::jsonb))
    is true
  ),
  status text not null default 'drafted'
    check (status in ('drafted', 'proposed', 'approved_to_launch', 'launched', 'ended', 'rejected')),
  approval_id uuid,
  actual_spend_inr numeric(12, 2) check (actual_spend_inr >= 0 and actual_spend_inr <> 'NaN'::numeric),
  actual_result jsonb,
  created_at timestamptz not null default now(),
  foreign key (org_id, content_item_id) references public.content_items (org_id, id),
  foreign key (org_id, approval_id) references public.approvals (org_id, id),
  unique (org_id, request_id),
  check (status not in ('approved_to_launch', 'launched', 'ended') or approval_id is not null)
);

-- CMO reuses T09 decisions, Founder authorization, expiry, and audit.
alter table public.approvals drop constraint approvals_kind_check;
alter table public.approvals add constraint approvals_kind_check check (kind in
  ('agent_activation', 'agent_version', 'bulk_edit', 'soft_delete', 'contact_merge', 'content_publish', 'ad_launch'));

-- UTC text makes the review snapshot independent of a caller's TimeZone.
create function swarm_private.cmo_utc(p_time timestamptz)
returns text language sql stable set search_path = '' as $$
  select to_char(p_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
$$;

create function swarm_private.cmo_hash(p_snapshot jsonb)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_snapshot::text, 'UTF8')), 'hex')
$$;

create function swarm_private.cmo_content_snapshot(p public.content_items)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'calendar_date', to_char(p.calendar_date, 'YYYY-MM-DD'), 'format', p.format,
    'caption', p.caption, 'hashtags', p.hashtags, 'alt_text', p.alt_text,
    'media_refs', p.media_refs, 'platform', p.platform, 'publish_at', swarm_private.cmo_utc(p.publish_at))
$$;

create function swarm_private.cmo_ad_snapshot(p public.ad_proposals)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'content_item_id', p.content_item_id, 'objective', p.objective, 'audience', p.audience,
    'daily_budget_inr', p.daily_budget_inr, 'days', p.days,
    'total_inr', p.daily_budget_inr * p.days, 'expected', p.expected)
$$;

create function swarm_private.cmo_bound_approval(
  p_org_id integer, p_id uuid, p_kind text, p_subject_key text, p_subject_id uuid,
  p_snapshot jsonb, p_revision bigint default null)
returns public.approvals language sql stable set search_path = '' as $$
  select a from public.approvals a
  where a.org_id = p_org_id and a.id = p_id and a.kind = p_kind and a.status = 'approved'
    and a.payload ->> p_subject_key = p_subject_id::text
    and a.payload ->> 'content_hash' = swarm_private.cmo_hash(p_snapshot)
    and (p_revision is null or a.payload ->> 'content_revision' = p_revision::text)
$$;

create function swarm_private.cmo_identity_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.id, new.org_id, new.request_id) is distinct from (old.id, old.org_id, old.request_id) then
    raise exception 'CMO record identity is immutable' using errcode = '42501';
  end if;
  return new;
end
$$;

create function swarm_private.cmo_brief_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.published_at is not null then
      raise exception 'a brief version starts as a draft' using errcode = '42501';
    end if;
  elsif (new.version, new.created_at) is distinct from (old.version, old.created_at)
        or new.published_at is distinct from old.published_at then
    raise exception 'brief version and publication time are immutable' using errcode = '42501';
  elsif old.status = 'published' and new is distinct from old then
    raise exception 'a published brief needs a new version for edits' using errcode = '42501';
  elsif old.status = 'draft' and new.status = 'published' then
    new.published_at := clock_timestamp();
  end if;
  return new;
end
$$;

create trigger content_brief_guard before insert or update on public.content_brief
for each row execute function swarm_private.cmo_brief_guard();

create function swarm_private.cmo_content_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  approval public.approvals;
  snapshot jsonb;
  invalidated boolean := false;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'planned' or new.content_revision <> 1 or new.approval_id is not null then
      raise exception 'a content item starts as planned without approval' using errcode = '42501';
    end if;
    return new;
  end if;

  if (new.created_at, new.content_revision, new.approved_by, new.approved_at)
     is distinct from (old.created_at, old.content_revision, old.approved_by, old.approved_at) then
    raise exception 'content review metadata is maintained by the database' using errcode = '42501';
  end if;
  if new.approval_id is distinct from old.approval_id
     and not (old.status = 'reviewed' and new.status = 'approved') then
    raise exception 'approval can only be linked at gate 2' using errcode = '42501';
  end if;
  if (new.publish_request_id, new.published_at, new.post_link, new.platform_post_id)
     is distinct from (old.publish_request_id, old.published_at, old.post_link, old.platform_post_id)
     and not (old.status = 'approved' and new.status = 'published') then
    raise exception 'publication metadata can only be set at publication' using errcode = '42501';
  end if;

  snapshot := swarm_private.cmo_content_snapshot(new);
  if snapshot is distinct from swarm_private.cmo_content_snapshot(old) then
    if old.status in ('published', 'measured', 'skipped', 'failed') then
      raise exception 'a finalized content snapshot is immutable' using errcode = '42501';
    end if;
    new.content_revision := old.content_revision + 1;
    if old.status = 'approved' then
      if new.status not in ('approved', 'reviewed') then
        raise exception 'changed content needs a new gate 2 approval' using errcode = '42501';
      end if;
      invalidated := true;
      new.status := 'reviewed';
      new.approval_id := null;
      new.approved_by := null;
      new.approved_at := null;
    end if;
  end if;

  if new.status is distinct from old.status and not invalidated and not (
    (old.status, new.status) in (('planned', 'drafted'), ('drafted', 'reviewed'), ('reviewed', 'approved'),
                               ('approved', 'published'), ('published', 'measured'))
    or (old.status in ('planned', 'drafted', 'reviewed', 'approved') and new.status in ('skipped', 'failed'))
  ) then
    raise exception 'content cannot move from % to %', old.status, new.status using errcode = '42501';
  end if;

  if new.status in ('approved', 'published', 'measured') then
    approval := swarm_private.cmo_bound_approval(new.org_id, new.approval_id, 'content_publish',
      'content_item_id', new.id, snapshot, new.content_revision);
    if approval.id is null then
      raise exception 'content needs an approved gate 2 snapshot' using errcode = '42501';
    end if;
    if new.status in ('published', 'measured') and new.published_at < approval.decided_at then
      raise exception 'publication cannot precede gate 2' using errcode = '42501';
    end if;
    new.approved_by := approval.decided_by;
    new.approved_at := approval.decided_at;
  end if;
  return new;
end
$$;

create trigger content_items_guard before insert or update on public.content_items
for each row execute function swarm_private.cmo_content_guard();

create function swarm_private.cmo_ad_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  approval public.approvals;
  snapshot jsonb;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'drafted' or new.approval_id is not null then
      raise exception 'an ad starts as drafted without approval' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.created_at is distinct from old.created_at
     or (new.approval_id is distinct from old.approval_id and
        not (old.status = 'proposed' and new.status = 'approved_to_launch')) then
    raise exception 'ad approval can only be linked at approval to launch' using errcode = '42501';
  end if;

  snapshot := swarm_private.cmo_ad_snapshot(new);
  if old.status in ('approved_to_launch', 'launched', 'ended', 'rejected')
     and snapshot is distinct from swarm_private.cmo_ad_snapshot(old) then
    raise exception 'a finalized ad budget and brief are immutable' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and not (
    (old.status, new.status) in (('drafted', 'proposed'), ('proposed', 'approved_to_launch'),
      ('approved_to_launch', 'launched'), ('launched', 'ended'))
    or (old.status in ('drafted', 'proposed', 'approved_to_launch') and new.status = 'rejected')
  ) then
    raise exception 'ad cannot move from % to %', old.status, new.status using errcode = '42501';
  end if;

  if new.status in ('approved_to_launch', 'launched', 'ended') then
    approval := swarm_private.cmo_bound_approval(new.org_id, new.approval_id, 'ad_launch',
      'ad_proposal_id', new.id, snapshot);
    if approval.id is null then
      raise exception 'ad needs a Founder-approved budget snapshot' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger ad_proposals_guard before insert or update on public.ad_proposals
for each row execute function swarm_private.cmo_ad_guard();

-- Derive the exact review payload inside the database even on a direct INSERT.
-- CMO approvals carry only CMO fields. They cannot authorize another T04 tool.
create function swarm_private.cmo_snapshot_approval()
returns trigger language plpgsql set search_path = '' as $$
declare
  item public.content_items%rowtype;
  ad public.ad_proposals%rowtype;
  snapshot jsonb;
begin
  if new.kind = 'content_publish' then
    select * into item from public.content_items
    where org_id = new.org_id and id = (new.payload ->> 'content_item_id')::uuid and status = 'reviewed';
    if not found or new.payload is distinct from jsonb_build_object('content_item_id', item.id) then
      raise exception 'gate 2 needs a reviewed item in the same organization' using errcode = '42501';
    end if;
    snapshot := swarm_private.cmo_content_snapshot(item);
    new.payload := new.payload || jsonb_build_object('gate', 2, 'content_revision', item.content_revision);
  else
    select * into ad from public.ad_proposals
    where org_id = new.org_id and id = (new.payload ->> 'ad_proposal_id')::uuid and status = 'proposed';
    if not found or new.payload is distinct from jsonb_build_object('ad_proposal_id', ad.id) then
      raise exception 'ad approval needs a proposed budget in the same organization' using errcode = '42501';
    end if;
    snapshot := swarm_private.cmo_ad_snapshot(ad);
  end if;
  new.payload := new.payload || jsonb_build_object('snapshot', snapshot, 'content_hash', swarm_private.cmo_hash(snapshot));
  return new;
end
$$;

create trigger cmo_snapshot_approval before insert on public.approvals
for each row when (new.kind in ('content_publish', 'ad_launch'))
execute function swarm_private.cmo_snapshot_approval();

-- The T09 RPC supplies the signed-in Founder context. A service write cannot
-- turn a CMO approval into a human decision by supplying an operator ID.
create function swarm_private.cmo_require_founder_session()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.operators o
    where o.org_id = new.org_id and o.id = new.decided_by and o.role = 'founder'
      and lower(o.email) = lower(auth.jwt() ->> 'email')
  ) then
    raise exception 'the CMO decision requires the signed-in Founder' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger cmo_require_founder_session before update of status on public.approvals
for each row when (old.status = 'pending' and new.status in ('approved', 'rejected')
  and new.kind in ('content_publish', 'ad_launch'))
execute function swarm_private.cmo_require_founder_session();

-- The T09 decision and the CMO state transition are one transaction.
create function swarm_private.cmo_apply_approval()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kind = 'content_publish' then
    update public.content_items set status = 'approved', approval_id = new.id
    where org_id = new.org_id and id = (new.payload ->> 'content_item_id')::uuid and status = 'reviewed';
  else
    update public.ad_proposals set status = 'approved_to_launch', approval_id = new.id
    where org_id = new.org_id and id = (new.payload ->> 'ad_proposal_id')::uuid and status = 'proposed';
  end if;
  if not found then
    raise exception 'the CMO review is no longer pending' using errcode = '55000';
  end if;
  return null;
end
$$;

create trigger cmo_apply_approval after update of status on public.approvals
for each row when (new.status = 'approved' and new.kind in ('content_publish', 'ad_launch'))
execute function swarm_private.cmo_apply_approval();

create or replace function public.request_action_approval(
  p_org_id integer, p_request_id uuid, p_kind text, p_payload jsonb, p_requested_by text)
returns public.approvals
language plpgsql
set search_path = ''
as $$
declare
  approval public.approvals%rowtype;
  original_payload jsonb;
begin
  if p_org_id is null or p_request_id is null or p_kind is null
     or p_kind not in ('bulk_edit', 'soft_delete', 'contact_merge', 'content_publish', 'ad_launch')
     or jsonb_typeof(p_payload) is distinct from 'object'
     or coalesce(btrim(p_requested_by), '') = '' then
    raise exception 'invalid action approval request' using errcode = '22023';
  end if;

  -- Serialize CMO request creation within the org so a concurrent replay
  -- can read the first receipt without taking a fresh review snapshot.
  if p_kind in ('content_publish', 'ad_launch') then
    perform 1 from public.orgs where org_id = p_org_id for no key update;
  end if;

  -- Replays should work after approval or even after the underlying item changed.
  select * into approval from public.approvals where id = p_request_id;
  if not found then
    insert into public.approvals (id, org_id, kind, payload, requested_by, created_at)
    values (p_request_id, p_org_id, p_kind, p_payload, p_requested_by, clock_timestamp())
    on conflict (id) do nothing
    returning * into approval;
    if found then
      perform swarm_private.approval_event(approval, 'system', 'approval queue', 'requested');
      return approval;
    end if;
    select * into approval from public.approvals where id = p_request_id;
  end if;

  original_payload := case approval.kind
    when 'content_publish' then approval.payload - array['snapshot', 'content_hash', 'content_revision', 'gate']
    when 'ad_launch' then approval.payload - array['snapshot', 'content_hash']
    else approval.payload end;
  if approval.org_id is distinct from p_org_id or approval.kind is distinct from p_kind
     or original_payload is distinct from p_payload or approval.requested_by is distinct from p_requested_by then
    raise exception 'approval request ID already used' using errcode = '22023';
  end if;
  return approval;
end
$$;

create function swarm_private.cmo_publish_ref(p_item uuid, p_time timestamptz, p_link text, p_platform_id text)
returns text language sql stable set search_path = '' as $$
  select 'content_items:' || p_item || ':' || swarm_private.cmo_hash(jsonb_build_object(
    'published_at', swarm_private.cmo_utc(p_time), 'post_link', p_link, 'platform_post_id', p_platform_id))
$$;

create function swarm_private.cmo_log_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key)
  values (new.org_id, 'system', 'CMO', tg_table_name, tg_table_name || ':' || new.id,
          'created', 'cmo:create:' || tg_table_name || ':' || new.request_id);
  return null;
end
$$;

create function swarm_private.cmo_log_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key)
  values (new.org_id, 'system', 'CMO', tg_table_name, tg_table_name || ':' || new.id,
          new.status, 'cmo:status:' || tg_table_name || ':' || new.id || ':' || new.status);
  return null;
end
$$;

create function swarm_private.cmo_log_content_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key, loop_run_id)
    values (new.org_id, 'system', 'CMO', 'record_content_publication',
      swarm_private.cmo_publish_ref(new.id, new.published_at, new.post_link, new.platform_post_id),
      'published', 'cmo:publish:' || new.publish_request_id, new.loop_run_id);
  else
    insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key, loop_run_id)
    values (new.org_id, 'system', 'CMO', 'content_items', 'content_items:' || new.id,
      case when old.approval_id is not null and new.approval_id is null then 'approval invalidated'
        when new.status = old.status then 'snapshot edited' else new.status end,
      'cmo:content:' || new.id || ':' || new.content_revision || ':' || new.status, new.loop_run_id);
  end if;
  return null;
end
$$;

create trigger content_brief_log_status after update on public.content_brief
for each row when (new.status is distinct from old.status) execute function swarm_private.cmo_log_status();
create trigger ad_proposals_log_status after update on public.ad_proposals
for each row when (new.status is distinct from old.status) execute function swarm_private.cmo_log_status();
create trigger content_items_log_status after update on public.content_items
for each row when (new.status is distinct from old.status or new.content_revision <> old.content_revision)
execute function swarm_private.cmo_log_content_update();

-- The publishing adapter will call this after a successful platform action.
-- The RPC only records that action. A refused request returns normally so its
-- event commits. Direct invalid writes still fail in the row guard.
create function public.record_content_publication(
  p_org_id integer, p_content_item_id uuid, p_request_id uuid, p_published_at timestamptz,
  p_post_link text default null, p_platform_post_id text default null)
returns jsonb language plpgsql set search_path = '' as $$
declare
  item public.content_items%rowtype;
  approval public.approvals;
  event public.events%rowtype;
  why text;
  key text := 'cmo:publish:' || p_request_id;
  input text := swarm_private.cmo_publish_ref(p_content_item_id, p_published_at, p_post_link, p_platform_post_id);
begin
  if p_org_id is null or p_content_item_id is null or p_request_id is null then
    raise exception 'invalid publication request' using errcode = '22023';
  end if;
  -- Serialize request receipts even when the requested item does not exist.
  perform 1 from public.orgs where org_id = p_org_id for no key update;
  if not found then raise exception 'organization unavailable' using errcode = '42501'; end if;

  select * into event from public.events where org_id = p_org_id and idempotency_key = key;
  if found then
    if event.input_ref is distinct from input or event.tool is distinct from 'record_content_publication' then
      raise exception 'publication request ID already used' using errcode = '22023';
    end if;
    if event.result = 'published' then return jsonb_build_object('status', 'published'); end if;
    return jsonb_build_object('status', 'refused', 'reason', split_part(event.result, ':', 2));
  end if;

  select * into item from public.content_items
  where org_id = p_org_id and id = p_content_item_id for update;
  if not found then
    why := 'item_unavailable';
  elsif item.status in ('published', 'measured') then
    why := 'already_published';
  elsif item.status <> 'approved' then
    why := 'approval_required';
  else
    approval := swarm_private.cmo_bound_approval(item.org_id, item.approval_id, 'content_publish', 'content_item_id',
      item.id, swarm_private.cmo_content_snapshot(item), item.content_revision);
    if approval.id is null then
      why := 'approval_required';
    elsif p_published_at < approval.decided_at then
      why := 'publication_before_approval';
    end if;
  end if;

  if why is null and (p_published_at is null or btrim(p_post_link) = '' or btrim(p_platform_post_id) = '') then
    why := 'invalid_publish_metadata';
  end if;
  if why is not null then
    insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key, loop_run_id)
    values (p_org_id, 'system', 'CMO', 'record_content_publication', input, 'refused:' || why, key, item.loop_run_id);
    return jsonb_build_object('status', 'refused', 'reason', why);
  end if;

  update public.content_items set status = 'published', publish_request_id = p_request_id,
    published_at = p_published_at, post_link = p_post_link, platform_post_id = p_platform_post_id
  where org_id = p_org_id and id = item.id;
  return jsonb_build_object('status', 'published');
end
$$;

-- Keep the Console read-only and tenant-scoped, like the T03 core tables.
do $$
declare relation text;
begin
  foreach relation in array array['content_brief', 'content_items', 'platform_connections', 'post_metrics', 'ad_proposals'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('grant select, insert, update on public.%I to service_role', relation);
    execute format(
      'create policy read_own_org on public.%I for select to authenticated
        using (org_id = (select swarm_private.current_org_id()))', relation);
    execute format('create trigger cmo_identity_guard before update on public.%I
      for each row execute function swarm_private.cmo_identity_guard()', relation);
    execute format('create trigger cmo_log_insert after insert on public.%I
      for each row execute function swarm_private.cmo_log_insert()', relation);
  end loop;
end
$$;

revoke all on function public.record_content_publication(integer, uuid, uuid, timestamptz, text, text),
  public.request_action_approval(integer, uuid, text, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.record_content_publication(integer, uuid, uuid, timestamptz, text, text),
  public.request_action_approval(integer, uuid, text, jsonb, text) to service_role;

revoke all on function swarm_private.cmo_utc(timestamptz), swarm_private.cmo_hash(jsonb),
  swarm_private.cmo_content_snapshot(public.content_items), swarm_private.cmo_ad_snapshot(public.ad_proposals),
  swarm_private.cmo_bound_approval(integer, uuid, text, text, uuid, jsonb, bigint),
  swarm_private.cmo_publish_ref(uuid, timestamptz, text, text), swarm_private.cmo_identity_guard(),
  swarm_private.cmo_brief_guard(), swarm_private.cmo_content_guard(), swarm_private.cmo_ad_guard(),
  swarm_private.cmo_snapshot_approval(), swarm_private.cmo_require_founder_session(),
  swarm_private.cmo_apply_approval(), swarm_private.cmo_log_insert(),
  swarm_private.cmo_log_status(), swarm_private.cmo_log_content_update()
  from public, anon, authenticated, service_role;
grant execute on function swarm_private.cmo_utc(timestamptz), swarm_private.cmo_hash(jsonb),
  swarm_private.cmo_content_snapshot(public.content_items), swarm_private.cmo_ad_snapshot(public.ad_proposals),
  swarm_private.cmo_bound_approval(integer, uuid, text, text, uuid, jsonb, bigint),
  swarm_private.cmo_publish_ref(uuid, timestamptz, text, text) to service_role;
