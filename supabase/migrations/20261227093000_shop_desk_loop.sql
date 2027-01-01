-- T08 adds durable review checkpoints to the existing loop tables. T04 still
-- owns tool authorization, caps and tool-call idempotency.
alter table public.loop_runs
  add column operator_id uuid,
  add column active_request_id uuid,
  add column review_request_id uuid,
  add column review_started_at timestamptz,
  add column review_time interval not null default interval '0',
  add foreign key (org_id, operator_id) references public.operators (org_id, id),
  add check (review_time >= interval '0');

create table public.loop_turns (
  org_id integer not null,
  request_id uuid not null,
  loop_run_id uuid not null,
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  started_at timestamptz not null default clock_timestamp(),
  save_call_id uuid,
  result jsonb,
  primary key (org_id, request_id),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id),
  foreign key (org_id, save_call_id) references public.tool_calls (org_id, id)
);
alter table public.loop_turns enable row level security;
revoke all on public.loop_turns from public, anon, authenticated, service_role;
grant select, insert, update on public.loop_turns to service_role;
grant execute on function swarm_private.tighter_cap(numeric, jsonb, text) to service_role;

create function public.loop_turn_claim(
  p_org_id integer, p_operator_id uuid, p_run_id uuid, p_request_id uuid,
  p_agent_id uuid, p_expected_review_id uuid, p_input_hash text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  run public.loop_runs%rowtype;
  turn public.loop_turns%rowtype;
  interrupted public.loop_turns%rowtype;
  version public.agent_versions%rowtype;
  org_token_limit integer;
  prior jsonb;
  recovered jsonb;
  token_limit integer;
begin
  if p_org_id is null or p_operator_id is null or p_run_id is null or p_request_id is null
     or p_input_hash is null or p_input_hash !~ '^[0-9a-f]{64}$'
     or (p_agent_id is not null and (p_expected_review_id is not null or p_run_id <> p_request_id))
     or (p_agent_id is null and p_expected_review_id is null) then
    raise exception 'invalid loop turn' using errcode = '22023';
  end if;
  if not exists (select 1 from public.operators where org_id = p_org_id and id = p_operator_id) then
    return jsonb_build_object('status', 'unavailable');
  end if;

  -- T04 takes this lock before it can reserve or finish a tool call. Keep the
  -- same lock order when a turn may need to reconcile its write receipt.
  select max_tokens_per_call into org_token_limit from public.caps where org_id = p_org_id for update;
  if not found then raise exception 'loop organization has no caps' using errcode = '42501'; end if;

  if p_agent_id is not null then
    if exists (select 1 from public.loop_turns where org_id = p_org_id
        and request_id = p_request_id and loop_run_id <> p_run_id) then
      return jsonb_build_object('status', 'stale');
    end if;
    select * into version from public.agent_versions
    where org_id = p_org_id and agent_id = p_agent_id and status = 'active';
    if found then
      insert into public.loop_runs (id, org_id, agent_version_id, operator_id, input_refs)
      values (p_run_id, p_org_id, version.id, p_operator_id, jsonb_build_array(p_request_id))
      on conflict (id) do nothing;
    end if;
  end if;

  select * into run from public.loop_runs
  where org_id = p_org_id and id = p_run_id and operator_id = p_operator_id
  for update;
  if not found then return jsonb_build_object('status', 'unavailable'); end if;

  select * into turn from public.loop_turns where org_id = p_org_id and request_id = p_request_id;
  if found then
    if turn.loop_run_id <> run.id or turn.input_hash <> p_input_hash then
      return jsonb_build_object('status', 'stale');
    end if;
    if turn.result is not null then return jsonb_build_object('status', 'replay', 'result', turn.result); end if;
  end if;
  if run.active_request_id is not null then
    select * into interrupted from public.loop_turns
    where org_id = run.org_id and loop_run_id = run.id and request_id = run.active_request_id;
    if not found then raise exception 'active loop turn missing' using errcode = '55000'; end if;
    if interrupted.started_at > clock_timestamp() - interval '1 minute' then
      return jsonb_build_object('status', 'busy');
    end if;
    recovered := swarm_private.recover_loop_turn(run, interrupted);
    if interrupted.request_id = p_request_id then
      return jsonb_build_object('status', 'replay', 'result', recovered);
    end if;
    select * into run from public.loop_runs where id = run.id;
  end if;

  if p_agent_id is null then
    if run.status <> 'waiting_review' or run.review_request_id is distinct from p_expected_review_id then
      return jsonb_build_object('status', 'stale');
    end if;
    select result into prior from public.loop_turns
    where org_id = run.org_id and request_id = run.review_request_id and loop_run_id = run.id;
  elsif run.stage <> 1 or run.status <> 'running' then
    return jsonb_build_object('status', 'stale');
  end if;

  select * into version from public.agent_versions where org_id = run.org_id and id = run.agent_version_id;
  token_limit := floor(swarm_private.tighter_cap(org_token_limit, version.caps, 'max_tokens_per_call'))::integer;

  insert into public.loop_turns (org_id, request_id, loop_run_id, input_hash)
  values (p_org_id, p_request_id, run.id, p_input_hash)
  on conflict (org_id, request_id) do nothing;
  if not found then return jsonb_build_object('status', 'stale'); end if;

  update public.loop_runs set status = 'running', active_request_id = p_request_id,
    review_time = review_time + coalesce(greatest(clock_timestamp() - review_started_at, interval '0'), interval '0'),
    review_started_at = null
  where id = run.id;
  return jsonb_build_object('status', 'acquired', 'previous', prior, 'context', jsonb_build_object(
    'orgId', run.org_id, 'operatorId', run.operator_id, 'runId', run.id, 'requestId', p_request_id,
    'model', version.model, 'promptVersion', version.prompt_version, 'maxTokens', token_limit, 'roundsUsed', run.rounds_used));
end
$$;

create function public.loop_turn_finish(
  p_org_id integer, p_operator_id uuid, p_run_id uuid, p_request_id uuid,
  p_result jsonb, p_stages integer[], p_feedback jsonb, p_outcome jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  run public.loop_runs%rowtype;
  result_status text := p_result ->> 'status';
  result_stage integer := (p_result ->> 'stage')::integer;
  rounds_used integer := (p_result ->> 'roundsUsed')::integer;
begin
  select * into run from public.loop_runs
  where org_id = p_org_id and id = p_run_id and operator_id = p_operator_id for update;
  if not found then raise exception 'loop run unavailable' using errcode = '42501'; end if;
  if run.active_request_id is distinct from p_request_id then
    if exists (select 1 from public.loop_turns where org_id = run.org_id and loop_run_id = run.id
        and request_id = p_request_id and result = p_result) then return; end if;
    raise exception 'loop turn unavailable' using errcode = '42501';
  end if;

  if result_status is null or result_status not in ('waiting_review', 'done', 'stopped', 'failed')
     or result_stage is null or result_stage not between 1 and 13
     or rounds_used is null or rounds_used not between run.rounds_used and least(3, run.rounds_used + 1)
     or (result_status = 'waiting_review' and (p_result ->> 'reviewId') is distinct from p_request_id::text)
     or p_stages is null or exists (select 1 from unnest(p_stages) n where n is null or n not between 1 and 13) then
    raise exception 'invalid loop result' using errcode = '22023';
  end if;

  update public.loop_turns set result = p_result
  where org_id = run.org_id and loop_run_id = run.id and request_id = p_request_id and result is null;
  if not found then raise exception 'loop turn unavailable' using errcode = '42501'; end if;

  update public.loop_runs set
    status = result_status, stage = result_stage, rounds_used = (p_result ->> 'roundsUsed')::integer,
    active_request_id = null,
    review_request_id = case when result_status = 'waiting_review' then p_request_id end,
    review_started_at = case when result_status = 'waiting_review' then clock_timestamp() end
  where id = run.id;

  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key, loop_run_id)
  select run.org_id,
         case when n in (8, 10) and run.review_request_id is not null then 'human' else 'system' end,
         case when n in (8, 10) and run.review_request_id is not null then run.operator_id::text else 'loop runner' end,
         'loop_runner', 'turn:' || p_request_id,
         'stage:' || n, 'loop:' || run.id || ':' || p_request_id || ':stage:' || ord, run.id
  from unnest(p_stages) with ordinality as visited(n, ord);

  if p_feedback is not null then
    insert into public.feedback (org_id, loop_run_id, stage, before, after, comment, given_by)
    values (run.org_id, run.id, 8, nullif(p_feedback -> 'before', 'null'::jsonb),
            nullif(p_feedback -> 'after', 'null'::jsonb), p_feedback ->> 'comment', run.operator_id);
  end if;
  if p_outcome is not null then
    insert into public.outcomes (org_id, loop_run_id, metric, value, source, measured_on)
    values (run.org_id, run.id, p_outcome ->> 'metric', (p_outcome ->> 'value')::numeric,
            'shop desk', (clock_timestamp() at time zone 'Asia/Kolkata')::date);
  end if;
end
$$;

-- Called with the org's T04 lock and the run row locked. A committed mutation
-- has a receipt even if the worker died before recording its tool or turn result.
create function swarm_private.recover_loop_turn(run public.loop_runs, turn public.loop_turns)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  recovered jsonb;
  idle_from timestamptz;
  recovery_time timestamptz := clock_timestamp();
  call_prefix text := 'loop:' || run.id || ':' || turn.request_id || ':';
begin
  if turn.save_call_id is not null then
    perform public.tool_call_finish(run.org_id, turn.save_call_id, true, 'save recovered');
    recovered := jsonb_build_object('status', 'done', 'stage', 13, 'roundsUsed', run.rounds_used, 'outcome', 'saved');
    perform public.loop_turn_finish(run.org_id, run.operator_id, run.id, turn.request_id,
      recovered, array[10, 11, 12, 13], null, '{"metric":"record_saved","value":1}'::jsonb);
    return recovered;
  end if;

  select result into recovered from public.loop_turns
  where org_id = run.org_id and loop_run_id = run.id and request_id = run.review_request_id;
  if recovered is null then
    recovered := jsonb_build_object('status', 'stopped', 'stage', run.stage, 'roundsUsed', run.rounds_used,
      'message', 'The previous request was interrupted. Start a new enquiry or use the manual Add form.');
    perform public.loop_turn_finish(run.org_id, run.operator_id, run.id, turn.request_id,
      recovered, array[]::integer[], null, null);
    return recovered;
  end if;

  -- Restore the last reviewed proposal. Leave uncertain tool usage reserved by
  -- T04, and exclude only time after all recorded work is known to have stopped.
  select case when count(*) filter (where status = 'running') = 0
    then greatest(turn.started_at, max(finished_at)) end
  into idle_from from public.tool_calls
  where org_id = run.org_id and loop_run_id = run.id
    and left(idempotency_key, length(call_prefix)) = call_prefix;

  update public.loop_turns set result = recovered
  where org_id = run.org_id and request_id = turn.request_id and loop_run_id = run.id;
  update public.loop_runs set status = 'waiting_review', active_request_id = null,
    review_time = review_time + coalesce(greatest(recovery_time - idle_from, interval '0'), interval '0'),
    review_started_at = recovery_time
  where id = run.id;
  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key, loop_run_id)
  values (run.org_id, 'system', 'loop runner', 'loop_runner', 'turn:' || turn.request_id,
          'review restored after interruption', call_prefix || 'recovered', run.id);
  return recovered;
end
$$;

create function public.shop_desk_lookup(p_org_id integer, p_query text, p_value text, p_today date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  output jsonb;
  day_start timestamptz := p_today::timestamp at time zone 'Asia/Kolkata';
  week_start timestamptz := date_trunc('week', p_today::timestamp) at time zone 'Asia/Kolkata';
begin
  case p_query
    when 'opportunity' then
      select coalesce(jsonb_agg(to_jsonb(matches) order by matches."createdAt", matches.id), '[]'::jsonb) into output from (
        select o.id, o.need, o.created_at as "createdAt", o.updated_at as "updatedAt", o.stage,
               o.next_action as "nextAction", o.next_action_due as "nextActionDue",
               o.parked_until as "parkedUntil", o.lost_reason as "lostReason"
        from public.opportunities o join public.contacts c on (c.org_id, c.id) = (o.org_id, o.contact_id)
        where o.org_id = p_org_id and c.deleted_at is null and o.deleted_at is null
          and o.stage not in ('Won', 'Lost') and (lower(c.name) = lower(p_value) or c.phone = p_value)
      ) matches;
    when 'contact' then
      select coalesce(jsonb_agg(to_jsonb(matches)), '[]'::jsonb) into output from (
        select id, name, phone, area from public.contacts
        where org_id = p_org_id and deleted_at is null and (lower(name) = lower(p_value) or phone = p_value)
        order by id limit 20
      ) matches;
    when 'category_week', 'due_today' then
      select coalesce(jsonb_agg(to_jsonb(matches)), '[]'::jsonb) into output from (
        select id, need, category, stage, next_action, next_action_due
        from public.opportunities where org_id = p_org_id and deleted_at is null and
          (case p_query when 'category_week' then category = p_value and created_at >= week_start
              and created_at < ((date_trunc('week', p_today::timestamp) + interval '7 days') at time zone 'Asia/Kolkata')
            else stage not in ('Won', 'Lost', 'Parked') and next_action_due >= day_start
              and next_action_due < ((p_today + 1)::timestamp at time zone 'Asia/Kolkata') end)
        order by next_action_due, id limit 20
      ) matches;
    else raise exception 'unknown Shop Desk query' using errcode = '22023';
  end case;
  return output;
end
$$;

create function public.shop_desk_save(
  p_org_id integer, p_operator_id uuid, p_run_id uuid, p_key text, p_proposal jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  contact_id uuid;
  reviewed jsonb;
  claim_id uuid;
  call_id uuid;
  receipt uuid;
  fields jsonb := p_proposal -> 'fields';
  target jsonb := p_proposal -> 'target';
  current_row public.opportunities%rowtype;
  next_stage text;
  computed_next_action text;
  next_due timestamptz;
  until_date timestamptz;
begin
  select t.result, r.active_request_id, c.id into reviewed, claim_id, call_id
  from public.loop_runs r
  join public.loop_turns t on (t.org_id, t.loop_run_id, t.request_id) = (r.org_id, r.id, r.review_request_id)
  join public.tool_calls c on (c.org_id, c.loop_run_id) = (r.org_id, r.id)
  where r.org_id = p_org_id and r.id = p_run_id and r.operator_id = p_operator_id
    and r.active_request_id is not null and c.tool = 'shop_desk_save' and c.status = 'running'
    and c.idempotency_key = p_key
    and c.idempotency_key = 'loop:' || r.id || ':' || r.active_request_id || ':shop_desk_save'
  for update of r;
  if not found or (reviewed -> 'proposal') is distinct from p_proposal
     or (reviewed -> 'missing') is distinct from '[]'::jsonb then
    raise exception 'Shop Desk write needs a confirmed, checked proposal' using errcode = '42501';
  end if;
  -- The receipt and the record change commit or roll back together. A late
  -- worker cannot save after recovery has cleared or replaced its request.
  update public.loop_turns set save_call_id = call_id
  where org_id = p_org_id and request_id = claim_id and loop_run_id = p_run_id
    and save_call_id is null and result is null;
  if not found then
    select save_call_id into receipt from public.loop_turns
    where org_id = p_org_id and request_id = claim_id and loop_run_id = p_run_id;
    if receipt = call_id then return; end if;
    raise exception 'Shop Desk turn already finalized' using errcode = '55000';
  end if;

  if p_proposal ->> 'kind' = 'capture' then
    if coalesce(btrim(fields ->> 'nextAction'), '') = '' or fields ->> 'nextActionDue' is null then
      raise exception 'an open opportunity needs its next action and due date' using errcode = '23514';
    end if;
    insert into public.contacts (org_id, phone, name, area)
    values (p_org_id, fields ->> 'phone', fields ->> 'name', fields ->> 'area')
    on conflict (org_id, phone) do nothing;
    select id into contact_id from public.contacts
    where org_id = p_org_id and phone = fields ->> 'phone' and deleted_at is null;
    if contact_id is null then raise exception 'contact unavailable' using errcode = '42501'; end if;
    insert into public.opportunities
      (id, org_id, contact_id, need, category, qty, unit, install_needed, source, next_action, next_action_due)
    values (p_run_id, p_org_id, contact_id, fields ->> 'need', fields ->> 'category', (fields ->> 'qty')::numeric,
            fields ->> 'unit', (fields ->> 'installNeeded')::boolean, fields ->> 'source', fields ->> 'nextAction',
            (fields ->> 'nextActionDue')::date::timestamp at time zone 'Asia/Kolkata');
    return;
  end if;

  if p_proposal ->> 'kind' is distinct from 'update' then raise exception 'unknown proposal' using errcode = '22023'; end if;
  select * into current_row from public.opportunities
  where org_id = p_org_id and id = (target ->> 'id')::uuid and deleted_at is null
    and updated_at = (target ->> 'updatedAt')::timestamptz for update;
  if not found then raise exception 'opportunity changed since review' using errcode = '55000'; end if;

  next_stage := coalesce(fields ->> 'stage', current_row.stage);
  if fields ? 'amount' and next_stage <> 'Won' then
    raise exception 'a paid amount needs a Won opportunity' using errcode = '23514';
  end if;
  computed_next_action := case when fields ? 'nextAction' then fields ->> 'nextAction' else current_row.next_action end;
  next_due := case when fields ? 'nextActionDue'
    then (fields ->> 'nextActionDue')::date::timestamp at time zone 'Asia/Kolkata' else current_row.next_action_due end;
  until_date := case when fields ? 'parkedUntil'
    then (fields ->> 'parkedUntil')::date::timestamp at time zone 'Asia/Kolkata' else current_row.parked_until end;
  if next_stage in ('Won', 'Lost') then
    computed_next_action := null;
    next_due := null;
    until_date := null;
  elsif next_stage <> 'Parked' and (coalesce(btrim(computed_next_action), '') = '' or next_due is null) then
    raise exception 'an open opportunity needs its next action and due date' using errcode = '23514';
  end if;
  update public.opportunities set
    stage = next_stage, next_action = computed_next_action, next_action_due = next_due,
    parked_until = until_date,
    won_amount_inr = case when next_stage = 'Won' then coalesce((fields ->> 'amount')::numeric, current_row.won_amount_inr) end,
    lost_reason = case when next_stage = 'Lost' then coalesce(fields ->> 'lostReason', current_row.lost_reason) end
  where id = current_row.id;
end
$$;

insert into public.tools (org_id, name, access, tables, needs_approval)
select org_id, spec.name, spec.access, spec.tables, false
from public.orgs
cross join (values ('shop_desk_parse', 'read', array[]::text[]),
  ('shop_desk_lookup', 'read', array['contacts', 'opportunities']),
  ('shop_desk_save', 'write', array['contacts', 'opportunities'])) as spec(name, access, tables)
on conflict (org_id, name) do nothing;

revoke all on function swarm_private.recover_loop_turn(public.loop_runs, public.loop_turns)
  from public, anon, authenticated, service_role;
grant execute on function swarm_private.recover_loop_turn(public.loop_runs, public.loop_turns) to service_role;

revoke all on function public.loop_turn_claim(integer, uuid, uuid, uuid, uuid, uuid, text),
  public.loop_turn_finish(integer, uuid, uuid, uuid, jsonb, integer[], jsonb, jsonb),
  public.shop_desk_lookup(integer, text, text, date),
  public.shop_desk_save(integer, uuid, uuid, text, jsonb)
from public, anon, authenticated, service_role;
grant execute on function public.loop_turn_claim(integer, uuid, uuid, uuid, uuid, uuid, text),
  public.loop_turn_finish(integer, uuid, uuid, uuid, jsonb, integer[], jsonb, jsonb),
  public.shop_desk_lookup(integer, text, text, date),
  public.shop_desk_save(integer, uuid, uuid, text, jsonb)
to service_role;

-- Keep the T04 limits and audit writes. Only the waiting-at-review interval is
-- excluded from the task deadline; legacy runs have a zero review interval.
create or replace function public.tool_call_begin(
  p_org_id integer,
  p_loop_run_id uuid,
  p_tool text,
  p_idempotency_key text,
  p_input_hash text,
  p_is_retry boolean default false,
  p_max_tokens integer default 0,
  p_estimated_inr numeric default 0,
  p_approval_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.caps%rowtype;
  existing public.tool_calls%rowtype;
  run public.loop_runs%rowtype;
  ver public.agent_versions%rowtype;
  t public.tools%rowtype;
  actor text;
  calls_cap numeric; retries_cap numeric; seconds_cap numeric; tokens_cap numeric;
  daily_cap numeric; monthly_cap numeric;
  calls_used integer; retries_used integer;
  day_start timestamptz; month_start timestamptz;
  spent_day numeric; spent_month numeric;
  cap_kind text;
  call_id uuid;
begin
  if p_org_id is null or p_loop_run_id is null or p_tool is null or p_idempotency_key is null
     or btrim(p_idempotency_key) = '' or length(p_idempotency_key) > 200
     or p_input_hash is null or p_input_hash !~ '^[0-9a-f]{64}$'
     or p_max_tokens is null or p_max_tokens < 0
     or p_estimated_inr is null or p_estimated_inr < 0 then
    raise exception 'tool_call_begin: invalid arguments' using errcode = '22023';
  end if;

  -- One lock per org: concurrent calls are checked against caps one at a time.
  select * into c from public.caps where org_id = p_org_id for update;
  if not found then
    raise exception 'org % has no caps; agents stay off', p_org_id using errcode = '42501';
  end if;

  select * into existing from public.tool_calls
  where org_id = p_org_id and idempotency_key = p_idempotency_key;
  if found then
    if existing.loop_run_id <> p_loop_run_id or existing.tool <> p_tool or existing.input_hash <> p_input_hash then
      return swarm_private.tool_call_denied(p_org_id, null, p_tool, p_idempotency_key, null, 'key_reused');
    end if;
    return jsonb_build_object('decision', 'duplicate', 'call_id', existing.id,
      'status', existing.status, 'result', existing.result);
  end if;

  select * into run from public.loop_runs where id = p_loop_run_id and org_id = p_org_id;
  if not found then
    return swarm_private.tool_call_denied(p_org_id, null, p_tool, p_idempotency_key, null, 'unknown_run');
  end if;
  select * into ver from public.agent_versions where id = run.agent_version_id and org_id = p_org_id;
  select a.name || ' v' || ver.version into actor from public.agents a where a.id = ver.agent_id;

  if run.status <> 'running' then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'run_not_running');
  end if;
  if run.operator_id is not null and (run.active_request_id is null or
      p_idempotency_key <> 'loop:' || run.id || ':' || run.active_request_id || ':' || p_tool) then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'stale_loop_turn');
  end if;
  if ver.status <> 'active' then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'agent_not_active');
  end if;

  select * into t from public.tools where org_id = p_org_id and name = p_tool;
  if not found then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'unknown_tool');
  end if;
  if not (p_tool = any (ver.allowed_tools)) then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'tool_not_allowed');
  end if;

  if t.needs_approval then
    if p_approval_id is null then
      perform swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'needs_approval');
      return jsonb_build_object('decision', 'needs_approval', 'tool', p_tool);
    end if;
    if not exists (
      select 1 from public.approvals a
      where a.id = p_approval_id and a.org_id = p_org_id and a.status = 'approved'
        and a.payload ->> 'tool' = p_tool and a.payload ->> 'loop_run_id' = run.id::text
        and a.payload ->> 'input_hash' = p_input_hash
    ) or exists (select 1 from public.tool_calls x where x.approval_id = p_approval_id) then
      return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'approval_invalid');
    end if;
  elsif p_approval_id is not null then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'approval_not_needed');
  end if;

  tokens_cap := swarm_private.tighter_cap(c.max_tokens_per_call, ver.caps, 'max_tokens_per_call');
  calls_cap := swarm_private.tighter_cap(c.max_tool_calls_per_task, ver.caps, 'max_tool_calls_per_task');
  retries_cap := swarm_private.tighter_cap(c.max_retries_per_task, ver.caps, 'max_retries_per_task');
  seconds_cap := swarm_private.tighter_cap(c.max_seconds_per_task, ver.caps, 'max_seconds_per_task');
  daily_cap := swarm_private.tighter_cap(c.daily_inr, ver.caps, 'daily_inr');
  monthly_cap := swarm_private.tighter_cap(c.monthly_inr, ver.caps, 'monthly_inr');

  if p_max_tokens > tokens_cap then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'token_cap');
  end if;
  if now() > run.created_at + run.review_time + make_interval(secs => seconds_cap) then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'task_time_cap');
  end if;
  select count(*), count(*) filter (where is_retry) into calls_used, retries_used
  from public.tool_calls where org_id = p_org_id and loop_run_id = run.id;
  if calls_used >= calls_cap then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'tool_call_cap');
  end if;
  if p_is_retry and retries_used >= retries_cap then
    return swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, 'retry_cap');
  end if;

  -- ₹ spent: recorded usage plus what every running call reserved, whichever day it
  -- started (its cost lands when it finishes, so in this period). A call stuck for an
  -- hour stops counting, so a crashed worker can't hold the budget forever.
  day_start := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  month_start := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  select coalesce(sum(cost_inr) filter (where created_at >= day_start), 0),
         coalesce(sum(cost_inr), 0)
    into spent_day, spent_month
  from public.usage where org_id = p_org_id and created_at >= month_start;
  select spent_day + coalesce(sum(reserved_inr), 0), spent_month + coalesce(sum(reserved_inr), 0)
    into spent_day, spent_month
  from public.tool_calls
  where org_id = p_org_id and status = 'running' and started_at >= now() - interval '1 hour';

  if spent_month + p_estimated_inr > monthly_cap or (monthly_cap > 0 and spent_month >= monthly_cap) then
    cap_kind := 'monthly';
  elsif spent_day + p_estimated_inr > daily_cap or (daily_cap > 0 and spent_day >= daily_cap) then
    cap_kind := 'daily';
  end if;
  if cap_kind is not null then
    insert into public.events (org_id, actor_kind, actor, result, idempotency_key)
    values (p_org_id, 'system', 'tool layer', 'cap_hit: ' || cap_kind || ' ₹ cap; agents in manual mode',
            'cap:' || cap_kind || ':' || to_char(now() at time zone 'Asia/Kolkata',
              case cap_kind when 'monthly' then 'YYYY-MM' else 'YYYY-MM-DD' end))
    on conflict (org_id, idempotency_key) do nothing;
    perform swarm_private.tool_call_denied(p_org_id, actor, p_tool, p_idempotency_key, run.id, cap_kind || '_inr_cap');
    return jsonb_build_object('decision', 'manual_mode', 'reason', cap_kind || '_inr_cap');
  end if;

  insert into public.tool_calls (org_id, loop_run_id, agent_version_id, tool_id, tool, idempotency_key,
                                 input_hash, is_retry, approval_id, max_tokens, reserved_inr)
  values (p_org_id, run.id, ver.id, t.id, p_tool, p_idempotency_key,
          p_input_hash, p_is_retry, p_approval_id, p_max_tokens, p_estimated_inr)
  returning id into call_id;

  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, model, prompt_version,
                             idempotency_key, loop_run_id)
  values (p_org_id, 'agent', actor, p_tool, 'tool_call:' || call_id, 'started', ver.model, ver.prompt_version,
          'tool:' || p_idempotency_key || ':start', run.id);

  return jsonb_build_object('decision', 'allow', 'call_id', call_id, 'max_tokens', p_max_tokens,
    'deadline', run.created_at + run.review_time + make_interval(secs => seconds_cap));
end
$$;
