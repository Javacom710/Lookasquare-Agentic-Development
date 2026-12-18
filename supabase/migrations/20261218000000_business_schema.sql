create table public.orgs (
  org_id integer primary key,
  name text not null
);

create table public.operators (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  email text not null check (email <> '' and email = btrim(email)),
  role text not null check (role in ('founder', 'operator'))
);

-- Each sign-in resolves to at most one organisation, regardless of email case.
create unique index operators_email_key on public.operators (lower(email));

create table public.customer_types (
  org_id integer not null references public.orgs (org_id),
  value text not null check (btrim(value) <> ''),
  primary key (org_id, value)
);

create table public.opportunity_sources (
  org_id integer not null references public.orgs (org_id),
  value text not null check (btrim(value) <> ''),
  primary key (org_id, value)
);

create table public.opportunity_categories (
  org_id integer not null references public.orgs (org_id),
  value text not null check (btrim(value) <> ''),
  primary key (org_id, value)
);

create table public.lost_reasons (
  org_id integer not null references public.orgs (org_id),
  value text not null check (btrim(value) <> ''),
  primary key (org_id, value)
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  phone text not null check (phone ~ '^[+][1-9][0-9]{1,14}$'),
  name text,
  area text,
  customer_type text,
  whatsapp_opt_in boolean not null default false,
  whatsapp_opt_in_at timestamptz,
  whatsapp_opt_in_how text,
  privacy_notice_at timestamptz,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (org_id, phone),
  unique (org_id, id),
  foreign key (org_id, customer_type) references public.customer_types (org_id, value)
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  contact_id uuid not null,
  need text not null check (btrim(need) <> ''),
  category text,
  qty numeric,
  unit text,
  install_needed boolean,
  source text,
  stage text not null default 'New' check (stage in
    ('New', 'Contacted', 'Price given', 'Sample/visit', 'Won', 'Lost', 'Parked')),
  value_estimate_inr numeric(14, 2),
  won_amount_inr numeric(14, 2),
  campaign_tag text,
  next_action text,
  next_action_due timestamptz,
  lost_reason text,
  lost_reason_note text,
  parked_until timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (stage <> 'Parked' or parked_until is not null),
  foreign key (org_id, contact_id) references public.contacts (org_id, id),
  foreign key (org_id, category) references public.opportunity_categories (org_id, value),
  foreign key (org_id, source) references public.opportunity_sources (org_id, value),
  foreign key (org_id, lost_reason) references public.lost_reasons (org_id, value)
);

create index opportunities_contact_idx on public.opportunities (org_id, contact_id);

insert into public.orgs (org_id, name) values (0, 'Demo (fictional)'), (1, 'LookaSquare');

insert into public.customer_types (org_id, value) values
  (1, 'end user'), (1, 'carpenter'), (1, 'contractor'), (1, 'builder'), (1, 'other');

insert into public.opportunity_sources (org_id, value) values
  (1, 'walk-in'), (1, 'phone call'), (1, 'WhatsApp direct'),
  (1, 'Google Business (call/WhatsApp)'), (1, 'Instagram'), (1, 'Facebook/Marketplace'),
  (1, 'referral'), (1, 'brought by carpenter/contractor'), (1, 'repeat customer'), (1, 'other');

insert into public.opportunity_categories (org_id, value) values
  (1, 'LVT/flooring'), (1, 'laminate'), (1, 'plywood'), (1, 'hardware'), (1, 'panels'),
  (1, 'installation only'), (1, 'other');

insert into public.lost_reasons (org_id, value) values
  (1, 'price'), (1, 'bought elsewhere'), (1, 'item/size not available'),
  (1, 'timing'), (1, 'no response'), (1, 'wanted credit'), (1, 'other');

create schema swarm_private;
revoke all on schema swarm_private from public;
grant usage on schema swarm_private to authenticated;

-- The table owner can read the allow-list without recursively invoking its RLS policy.
-- The JWT comes from Supabase Auth. Never use user-editable JWT metadata for identity.
create function swarm_private.current_org_id()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select org_id
  from public.operators
  where lower(email) = lower(auth.jwt() ->> 'email')
$$;

revoke all on function swarm_private.current_org_id() from public, anon, authenticated;
grant execute on function swarm_private.current_org_id() to authenticated;

create function swarm_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end
$$;

create trigger set_updated_at
before update on public.opportunities
for each row execute function swarm_private.set_updated_at();

-- Replace any default Supabase grants. Org and allow-list administration stays
-- privileged, and direct client deletes wait for the approval workflow.
do $$
declare
  relation text;
begin
  foreach relation in array array[
    'orgs', 'operators', 'customer_types', 'opportunity_sources',
    'opportunity_categories', 'lost_reasons', 'contacts', 'opportunities'
  ] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('grant all on public.%I to service_role', relation);
    execute format(
      'create policy read_own_org on public.%I for select to authenticated
       using (org_id = (select swarm_private.current_org_id()))', relation);
  end loop;

  foreach relation in array array[
    'customer_types', 'opportunity_sources', 'opportunity_categories', 'lost_reasons'
  ] loop
    execute format('grant insert, update (value) on public.%I to authenticated', relation);
    execute format(
      'create policy insert_own_org on public.%I for insert to authenticated
       with check (org_id = (select swarm_private.current_org_id()))', relation);
    execute format(
      'create policy update_own_org on public.%I for update to authenticated
       using (org_id = (select swarm_private.current_org_id()))
       with check (org_id = (select swarm_private.current_org_id()))', relation);
  end loop;

  foreach relation in array array['contacts', 'opportunities'] loop
    execute format(
      'create policy insert_own_org on public.%I for insert to authenticated
       with check (org_id = (select swarm_private.current_org_id())
                   and created_by = (select auth.uid()))', relation);
    execute format(
      'create policy update_own_org on public.%I for update to authenticated
       using (org_id = (select swarm_private.current_org_id()))
       with check (org_id = (select swarm_private.current_org_id()))', relation);
  end loop;
end
$$;

grant insert (org_id, phone, name, area, customer_type, whatsapp_opt_in,
              whatsapp_opt_in_at, whatsapp_opt_in_how, privacy_notice_at, notes),
      update (phone, name, area, customer_type, whatsapp_opt_in,
              whatsapp_opt_in_at, whatsapp_opt_in_how, privacy_notice_at, notes)
on public.contacts to authenticated;

grant insert (org_id, contact_id, need, category, qty, unit, install_needed, source,
              stage, value_estimate_inr, won_amount_inr, campaign_tag, next_action,
              next_action_due, lost_reason, lost_reason_note, parked_until),
      update (contact_id, need, category, qty, unit, install_needed, source, stage,
              value_estimate_inr, won_amount_inr, campaign_tag, next_action,
              next_action_due, lost_reason, lost_reason_note, parked_until)
on public.opportunities to authenticated;
