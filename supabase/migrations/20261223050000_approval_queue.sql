-- T09 approval queue (SPEC-01 §2-A3, A5 and T10). The service queues proposals.
-- The Console uses the signed-in Founder's JWT to decide. No client table writes.
-- One request UUID identifies an approval and is reused on request retries.

-- Use wall-clock time at the decision, including time spent waiting for locks.
create or replace function swarm_private.approvals_guard_decision()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  decision_time timestamptz := clock_timestamp();
begin
  if new.id is distinct from old.id or new.org_id is distinct from old.org_id
     or new.kind is distinct from old.kind or new.payload is distinct from old.payload
     or new.requested_by is distinct from old.requested_by
     or new.created_at is distinct from old.created_at or new.expires_at is distinct from old.expires_at then
    raise exception 'approval % is immutable except for its decision', old.id using errcode = '42501';
  end if;
  if old.status <> 'pending' then
    raise exception 'approval % is already %', old.id, old.status using errcode = '42501';
  end if;
  if new.status = 'expired' then
    if decision_time < old.expires_at then
      raise exception 'approval % has not expired yet', old.id using errcode = '42501';
    end if;
    return new;
  end if;
  if new.status in ('approved', 'rejected') then
    if decision_time >= old.expires_at then
      raise exception 'approval % expired at %', old.id, old.expires_at using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.operators o
      where o.id = new.decided_by and o.org_id = old.org_id and o.role = 'founder'
    ) then
      raise exception 'only a founder of org % may decide approval %', old.org_id, old.id using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create function swarm_private.approval_event(
  p_approval public.approvals, p_actor_kind text, p_actor text, p_action text)
returns void
language sql
set search_path = ''
as $$
  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key)
  values (p_approval.org_id, p_actor_kind, p_actor, 'approval_queue', 'approval:' || p_approval.id,
          p_action, 'approval:' || p_approval.id || ':' || p_action)
$$;

create function public.request_action_approval(
  p_org_id integer, p_request_id uuid, p_kind text, p_payload jsonb, p_requested_by text)
returns public.approvals
language plpgsql
set search_path = ''
as $$
declare
  approval public.approvals%rowtype;
begin
  if p_org_id is null or p_request_id is null or p_kind is null
     or p_kind not in ('bulk_edit', 'soft_delete', 'contact_merge')
     or jsonb_typeof(p_payload) is distinct from 'object'
     or coalesce(btrim(p_requested_by), '') = '' then
    raise exception 'invalid action approval request' using errcode = '22023';
  end if;

  insert into public.approvals (id, org_id, kind, payload, requested_by, created_at)
  values (p_request_id, p_org_id, p_kind, p_payload, p_requested_by, clock_timestamp())
  on conflict (id) do nothing
  returning * into approval;

  if found then
    perform swarm_private.approval_event(approval, 'system', 'approval queue', 'requested');
  else
    select * into approval from public.approvals where org_id = p_org_id and id = p_request_id;
    if not found or approval.kind <> p_kind or approval.payload <> p_payload
       or approval.requested_by <> p_requested_by then
      raise exception 'approval request ID already used' using errcode = '22023';
    end if;
  end if;
  return approval;
end
$$;

-- The draft and the review snapshot are created together. One lock per agent
-- serializes version numbering and activation, while the current version runs.
create function public.request_agent_version(
  p_org_id integer, p_agent_id uuid, p_request_id uuid, p_requested_by text,
  p_mandate text, p_allowed_tools text[], p_model text, p_caps jsonb, p_prompt_version text)
returns public.approvals
language plpgsql
set search_path = ''
as $$
declare
  approval public.approvals%rowtype;
  draft public.agent_versions%rowtype;
  next_version integer;
  kind text;
  settings jsonb;
begin
  if p_org_id is null or p_agent_id is null or p_request_id is null
     or coalesce(btrim(p_requested_by), '') = '' or coalesce(btrim(p_mandate), '') = ''
     or p_allowed_tools is null or array_position(p_allowed_tools, null) is not null
     or coalesce(btrim(p_model), '') = '' or jsonb_typeof(p_caps) is distinct from 'object'
     or coalesce(btrim(p_prompt_version), '') = '' then
    raise exception 'invalid agent version request' using errcode = '22023';
  end if;

  perform 1 from public.agents where org_id = p_org_id and id = p_agent_id for update;
  if not found then
    raise exception 'agent not found in this organization' using errcode = '42501';
  end if;

  settings := jsonb_build_object('agent_id', p_agent_id, 'mandate', p_mandate,
    'allowed_tools', p_allowed_tools, 'model', p_model, 'caps', p_caps, 'prompt_version', p_prompt_version);

  select * into approval from public.approvals where id = p_request_id;
  if found then
    if approval.org_id <> p_org_id or approval.kind not in ('agent_activation', 'agent_version')
       or approval.requested_by <> p_requested_by
       or (approval.payload - array['agent_version_id', 'version', 'content_hash']) <> settings then
      raise exception 'approval request ID already used' using errcode = '22023';
    end if;
    return approval;
  end if;

  select coalesce(max(v.version), 0) + 1,
         case when count(*) filter (where v.status <> 'draft') = 0 then 'agent_activation' else 'agent_version' end
  into next_version, kind
  from public.agent_versions v where v.org_id = p_org_id and v.agent_id = p_agent_id;

  insert into public.agent_versions (org_id, agent_id, version, mandate, allowed_tools, model, caps, prompt_version)
  values (p_org_id, p_agent_id, next_version, p_mandate, p_allowed_tools, p_model, p_caps, p_prompt_version)
  returning * into draft;

  -- The existing insert trigger binds the approval to the draft content hash.
  insert into public.approvals (id, org_id, kind, payload, requested_by, created_at)
  values (p_request_id, p_org_id, kind,
          settings || jsonb_build_object('agent_version_id', draft.id, 'version', draft.version),
          p_requested_by, clock_timestamp())
  returning * into approval;
  perform swarm_private.approval_event(approval, 'system', 'approval queue', 'requested');
  return approval;
end
$$;

-- The existing own-org RLS applies to the Console's pending inbox. An overdue
-- row stops appearing at its deadline, even before a maintenance sweep runs.
create function public.pending_approvals()
returns setof public.approvals
language sql
stable
set search_path = ''
as $$
  select a.* from public.approvals a
  where (select auth.uid()) is not null
    and a.status = 'pending' and a.expires_at > statement_timestamp()
  order by a.created_at, a.id
$$;

-- Only the signed-in Founder can decide, using the same allow-list as RLS.
-- Approval, activation, pausing the previous version and audit are atomic.
create function public.decide_approval(p_approval_id uuid, p_decision text)
returns public.approvals
language plpgsql
security definer
set search_path = ''
as $$
declare
  founder public.operators%rowtype;
  approval public.approvals%rowtype;
  draft public.agent_versions%rowtype;
  target_version_id uuid;
  target_status text;
  audit_kind text := 'human';
  audit_actor text;
  decision_time timestamptz;
begin
  if p_approval_id is null or p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'invalid approval decision' using errcode = '22023';
  end if;

  select * into founder from public.operators o
  where auth.uid() is not null and lower(o.email) = lower(auth.jwt() ->> 'email')
    and o.role = 'founder'
  for share;
  if not found then
    raise exception 'Founder authorization is required' using errcode = '42501';
  end if;

  select a.* into approval from public.approvals a
  where a.org_id = founder.org_id and a.id = p_approval_id
  for update;
  if not found then
    raise exception 'approval not found in this organization' using errcode = '42501';
  end if;
  if approval.status = 'expired' or (approval.status = p_decision and approval.decided_by = founder.id) then
    return approval;
  end if;
  if approval.status <> 'pending' then
    raise exception 'approval already decided' using errcode = '55000';
  end if;

  if p_decision = 'approved' and approval.kind in ('agent_activation', 'agent_version')
     and approval.expires_at > clock_timestamp() then
    target_version_id := (approval.payload ->> 'agent_version_id')::uuid;
    -- Lock the parent before the draft. Requests only read existing approvals
    -- after locking the parent; they do not take a decision lock on them.
    perform 1 from public.agents a
    join public.agent_versions v on (v.org_id, v.agent_id) = (a.org_id, a.id)
    where v.org_id = approval.org_id and v.id = target_version_id
    for update of a;
    if not found then
      raise exception 'approval has no agent version' using errcode = '55000';
    end if;

    select v.* into draft from public.agent_versions v
    where v.org_id = approval.org_id and v.id = target_version_id
    for update;
  end if;

  decision_time := clock_timestamp();
  target_status := p_decision;
  audit_actor := founder.id::text;
  if approval.expires_at <= decision_time then
    target_status := 'expired';
    audit_kind := 'system';
    audit_actor := 'approval queue';
  end if;
  if target_status = 'approved' and approval.kind in ('agent_activation', 'agent_version')
     and (draft.status is distinct from 'draft' or exists (
       select 1 from public.agent_versions v
       where v.org_id = draft.org_id and v.agent_id = draft.agent_id
         and v.version > draft.version and v.status <> 'draft'
     )) then
    raise exception 'approval no longer names a current draft' using errcode = '55000';
  end if;

  update public.approvals a set
    status = target_status,
    decided_by = case when target_status <> 'expired' then founder.id end,
    decided_at = case when target_status <> 'expired' then decision_time end
  where a.id = approval.id
  returning a.* into approval;

  if target_status = 'approved' and draft.id is not null then
    -- The T03 trigger rejects stale content before the previous version is paused.
    update public.agent_versions set status = 'approved', approval_id = approval.id where id = draft.id;
    update public.agent_versions set status = 'paused'
    where org_id = draft.org_id and agent_id = draft.agent_id and status = 'active';
    update public.agent_versions set status = 'active' where id = draft.id;

    insert into public.events
      (org_id, actor_kind, actor, tool, input_ref, result, model, prompt_version, idempotency_key)
    values (draft.org_id, 'human', audit_actor, 'approval_queue', 'agent_version:' || draft.id,
            'active', draft.model, draft.prompt_version, 'approval:' || approval.id || ':activation');
  end if;

  perform swarm_private.approval_event(approval, audit_kind, audit_actor, target_status);
  return approval;
end
$$;

-- Server maintenance can persist overdue statuses without a Founder session.
-- Each row is updated once. The audit and expiry writes share a transaction.
create function public.expire_approvals(p_org_id integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  approval public.approvals%rowtype;
  total integer := 0;
begin
  for approval in
    update public.approvals set status = 'expired'
    where org_id = p_org_id and status = 'pending' and expires_at <= statement_timestamp()
    returning *
  loop
    perform swarm_private.approval_event(approval, 'system', 'approval queue', 'expired');
    total := total + 1;
  end loop;
  return total;
end
$$;

revoke all on function swarm_private.approval_event(public.approvals, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function swarm_private.approval_event(public.approvals, text, text, text) to service_role;

revoke all on function public.request_action_approval(integer, uuid, text, jsonb, text),
  public.request_agent_version(integer, uuid, uuid, text, text, text[], text, jsonb, text),
  public.pending_approvals(), public.decide_approval(uuid, text), public.expire_approvals(integer)
  from public, anon, authenticated, service_role;

grant execute on function public.request_action_approval(integer, uuid, text, jsonb, text),
  public.request_agent_version(integer, uuid, uuid, text, text, text[], text, jsonb, text),
  public.expire_approvals(integer) to service_role;
grant execute on function public.pending_approvals(), public.decide_approval(uuid, text) to authenticated;
