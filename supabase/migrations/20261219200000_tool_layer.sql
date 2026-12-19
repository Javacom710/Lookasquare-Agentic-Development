-- T04 tool layer (SPEC-01 §2-A4, A6, A7, A8). Agents act only through registered
-- tools, and every call is checked here, in the database, before it runs:
--   * the run is live and its agent version is active;
--   * the tool is registered for the org and the version allows it;
--   * a tool that needs approval has an approved, unused Founder approval naming the
--     tool, the run and the SHA-256 of the exact input that will run;
--   * caps: tokens per call, tool calls / retries / seconds per task, ₹ per day and month
--     (org caps, tightened by the agent version's own caps when it sets lower ones);
--   * idempotency: one call per (org, key); a repeat with the same input returns the
--     first call, a different input under the same key is refused.
-- A money cap hit puts the org in manual mode for agents: calls stop, one cap_hit event
-- per cap per day tells the Founder, and human actions (Add form, search, Export) carry on
-- because they never go through this layer. Only server code (service_role) can call
-- these functions; the model never writes SQL.

create table public.tool_calls (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  loop_run_id uuid not null,
  agent_version_id uuid not null,
  tool_id uuid not null,
  tool text not null,
  idempotency_key text not null check (btrim(idempotency_key) <> '' and length(idempotency_key) <= 200),
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  is_retry boolean not null default false,
  approval_id uuid,
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  max_tokens integer not null check (max_tokens >= 0),
  reserved_inr numeric(12, 4) not null check (reserved_inr >= 0),
  cost_inr numeric(12, 4) check (cost_inr >= 0),
  tokens_in integer check (tokens_in >= 0),
  tokens_out integer check (tokens_out >= 0),
  result text check (length(result) <= 300),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (org_id, id),
  unique (org_id, idempotency_key),
  unique (approval_id),
  check ((status = 'running') = (finished_at is null)),
  foreign key (org_id, loop_run_id) references public.loop_runs (org_id, id),
  foreign key (org_id, agent_version_id) references public.agent_versions (org_id, id),
  foreign key (org_id, tool_id) references public.tools (org_id, id),
  foreign key (org_id, approval_id) references public.approvals (org_id, id)
);

create index tool_calls_run_idx on public.tool_calls (org_id, loop_run_id);
create index tool_calls_running_idx on public.tool_calls (org_id, started_at) where status = 'running';
create index usage_org_created_idx on public.usage (org_id, created_at);

alter table public.tool_calls enable row level security;
revoke all on public.tool_calls from public, anon, authenticated, service_role;
grant select on public.tool_calls to authenticated, service_role;
create policy read_own_org on public.tool_calls for select to authenticated
  using (org_id = swarm_private.current_org_id());

-- A cap from the agent version's caps jsonb, if it sets a lower whole number.
create function swarm_private.tighter_cap(org_cap numeric, agent_caps jsonb, cap_name text)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(agent_caps -> cap_name) = 'number' and (agent_caps ->> cap_name)::numeric >= 0
      then least(org_cap, (agent_caps ->> cap_name)::numeric)
    else org_cap
  end
$$;

-- Writes the event for a call that didn't run. Same key twice logs once.
create function swarm_private.tool_call_denied(
  p_org_id integer, p_actor text, p_tool text, p_key text, p_loop_run_id uuid, p_reason text)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  insert into public.events (org_id, actor_kind, actor, tool, result, idempotency_key, loop_run_id)
  values (p_org_id, 'agent', coalesce(p_actor, 'unknown agent'), left(p_tool, 100),
          'denied: ' || p_reason, 'tool:' || p_key || ':denied',
          (select r.id from public.loop_runs r where r.id = p_loop_run_id and r.org_id = p_org_id))
  on conflict (org_id, idempotency_key) do nothing;
  return jsonb_build_object('decision', 'deny', 'reason', p_reason);
end
$$;

create function public.tool_call_begin(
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
  if now() > run.created_at + make_interval(secs => seconds_cap) then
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
    'deadline', run.created_at + make_interval(secs => seconds_cap));
end
$$;

create function public.tool_call_finish(
  p_org_id integer,
  p_call_id uuid,
  p_ok boolean,
  p_result text,
  p_model text default null,
  p_tokens_in integer default 0,
  p_tokens_out integer default 0,
  p_cost_inr numeric default 0,
  p_latency_ms integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  call public.tool_calls%rowtype;
  ver public.agent_versions%rowtype;
  actor text;
  event_id uuid;
  summary text := left(coalesce(nullif(btrim(p_result), ''), case when p_ok then 'ok' else 'error' end), 300);
begin
  if p_org_id is null or p_call_id is null or p_ok is null
     or coalesce(p_tokens_in, 0) < 0 or coalesce(p_tokens_out, 0) < 0
     or coalesce(p_cost_inr, 0) < 0 or coalesce(p_latency_ms, 0) < 0 then
    raise exception 'tool_call_finish: invalid arguments' using errcode = '22023';
  end if;

  -- Same per-org lock as tool_call_begin, taken first in both, so a budget check never
  -- sees a call between "no longer running" and "usage recorded".
  perform 1 from public.caps where org_id = p_org_id for update;
  select * into call from public.tool_calls where id = p_call_id and org_id = p_org_id for update;
  if not found then
    raise exception 'tool call % not found in org %', p_call_id, p_org_id using errcode = '42501';
  end if;
  if call.status <> 'running' then
    return jsonb_build_object('status', call.status, 'result', call.result, 'duplicate', true);
  end if;

  update public.tool_calls set
    status = case when p_ok then 'succeeded' else 'failed' end,
    finished_at = now(), result = summary, cost_inr = coalesce(p_cost_inr, 0),
    tokens_in = coalesce(p_tokens_in, 0), tokens_out = coalesce(p_tokens_out, 0)
  where id = call.id;

  select * into ver from public.agent_versions where id = call.agent_version_id;
  select a.name || ' v' || ver.version into actor from public.agents a where a.id = ver.agent_id;

  insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, model, prompt_version,
                             tokens_in, tokens_out, cost_inr, latency_ms, idempotency_key, loop_run_id)
  values (p_org_id, 'agent', actor, call.tool, 'tool_call:' || call.id,
          case when p_ok then 'ok' else 'error' end || ': ' || summary,
          coalesce(p_model, ver.model), ver.prompt_version, coalesce(p_tokens_in, 0), coalesce(p_tokens_out, 0),
          coalesce(p_cost_inr, 0), p_latency_ms, 'tool:' || call.idempotency_key || ':end', call.loop_run_id)
  returning id into event_id;

  if p_model is not null or coalesce(p_cost_inr, 0) > 0 or coalesce(p_tokens_in, 0) + coalesce(p_tokens_out, 0) > 0 then
    insert into public.usage (org_id, event_id, loop_run_id, model, tokens_in, tokens_out, cost_inr, latency_ms)
    values (p_org_id, event_id, call.loop_run_id, coalesce(p_model, ver.model), coalesce(p_tokens_in, 0),
            coalesce(p_tokens_out, 0), coalesce(p_cost_inr, 0), p_latency_ms);
    update public.loop_runs set cost_inr = cost_inr + coalesce(p_cost_inr, 0) where id = call.loop_run_id;
  end if;

  return jsonb_build_object('status', case when p_ok then 'succeeded' else 'failed' end, 'result', summary);
end
$$;

-- Logs a call the server refused before asking for a slot (tool not in the code
-- registry, input that failed its schema). Nothing runs.
create function public.tool_call_reject(
  p_org_id integer, p_loop_run_id uuid, p_tool text, p_idempotency_key text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_org_id is null or p_tool is null or p_idempotency_key is null or btrim(p_idempotency_key) = ''
     or length(p_idempotency_key) > 200 or p_reason not in ('unknown_tool', 'invalid_input') then
    raise exception 'tool_call_reject: invalid arguments' using errcode = '22023';
  end if;
  return swarm_private.tool_call_denied(p_org_id, null, p_tool, p_idempotency_key, p_loop_run_id, p_reason);
end
$$;

revoke all on function swarm_private.tighter_cap(numeric, jsonb, text) from public;
revoke all on function swarm_private.tool_call_denied(integer, text, text, text, uuid, text) from public;
revoke all on function public.tool_call_begin(integer, uuid, text, text, text, boolean, integer, numeric, uuid)
  from public, anon, authenticated;
revoke all on function public.tool_call_finish(integer, uuid, boolean, text, text, integer, integer, numeric, integer)
  from public, anon, authenticated;
revoke all on function public.tool_call_reject(integer, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.tool_call_reject(integer, uuid, text, text, text) to service_role;
grant execute on function public.tool_call_begin(integer, uuid, text, text, text, boolean, integer, numeric, uuid) to service_role;
grant execute on function public.tool_call_finish(integer, uuid, boolean, text, text, integer, integer, numeric, integer)
  to service_role;
