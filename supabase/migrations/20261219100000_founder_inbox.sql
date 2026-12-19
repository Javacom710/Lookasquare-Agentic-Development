-- 0005 — T22 part A: Founder Inbox capture (OD-17). Himmy drops a link, photo, video,
-- idea, social page or post into the swarm as a content reference. Part B (the
-- reference_reader agent that summarises and tags) comes after T05 and T08.
-- Reference text is data, never instructions (SPEC-03 §4 rule 6).

create table public.reference_items (
  id uuid primary key default gen_random_uuid(),
  org_id integer not null references public.orgs (org_id),
  kind text not null check (kind in ('link', 'image', 'video', 'idea', 'social_page', 'post')),
  url text check (url ~ '^https?://[^[:space:]]+$' and length(url) <= 2048),
  storage_path text check (storage_path ~ '^[0-9]+/[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$'),
  note text check (length(note) <= 2000),
  tags text[] not null default '{}',
  use_for text[] not null default '{}',
  status text not null default 'new' check (status in ('new', 'processed', 'failed', 'archived')),
  summary text,
  source_title text check (length(source_title) <= 300),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  idempotency_key text not null check (btrim(idempotency_key) <> '' and length(idempotency_key) <= 100),
  unique (org_id, id),
  unique (org_id, idempotency_key),
  -- A file lives under its own org's folder in the references bucket.
  check (storage_path is null or split_part(storage_path, '/', 1) = org_id::text),
  -- Every kind carries something to look at: a file for photos and videos, a link for
  -- links, pages and posts, and a note for an idea.
  check (case kind
    when 'image' then storage_path is not null
    when 'video' then storage_path is not null or url is not null
    when 'idea' then note is not null and btrim(note) <> ''
    else url is not null
  end)
);

create index reference_items_org_created_idx on public.reference_items (org_id, created_at desc);

-- Operators save references and archive them. Status other than 'archived', summary
-- and tags are written by server code (part B). Nothing is deleted.
create function swarm_private.reference_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'new' or new.summary is not null then
      raise exception 'a new reference starts as new, without a summary' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status = 'archived' and new.status <> 'archived' then
    raise exception 'reference % is archived', old.id using errcode = '42501';
  end if;
  if current_user = 'authenticated' and (
       new.status <> 'archived'
       or (new.id, new.org_id, new.kind, new.url, new.storage_path, new.note, new.tags,
           new.use_for, new.summary, new.source_title, new.created_by, new.created_at,
           new.idempotency_key)
          is distinct from
          (old.id, old.org_id, old.kind, old.url, old.storage_path, old.note, old.tags,
           old.use_for, old.summary, old.source_title, old.created_by, old.created_at,
           old.idempotency_key)) then
    raise exception 'operators can only archive a reference' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger reference_items_guard
before insert or update on public.reference_items
for each row execute function swarm_private.reference_items_guard();

-- Every save and archive lands in the append-only event log, whoever made it.
create function swarm_private.reference_items_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key)
    values (new.org_id, 'human', coalesce(new.created_by::text, current_user), 'save_reference',
            'reference_items:' || new.id, 'saved ' || new.kind, 'reference:save:' || new.idempotency_key);
  elsif new.status = 'archived' and old.status <> 'archived' then
    insert into public.events (org_id, actor_kind, actor, tool, input_ref, result, idempotency_key)
    values (new.org_id, 'human', coalesce(auth.uid()::text, current_user), 'archive_reference',
            'reference_items:' || new.id, 'archived', 'reference:archive:' || new.id);
  end if;
  return null;
end
$$;

revoke all on function swarm_private.reference_items_log() from public;

create trigger reference_items_log
after insert or update on public.reference_items
for each row execute function swarm_private.reference_items_log();

alter table public.reference_items enable row level security;
revoke all on public.reference_items from public, anon, authenticated, service_role;
grant select on public.reference_items to authenticated;
grant insert (org_id, kind, url, storage_path, note, tags, use_for, source_title, idempotency_key),
      update (status)
  on public.reference_items to authenticated;
grant select, insert, update on public.reference_items to service_role;

create policy read_own_org on public.reference_items for select to authenticated
  using (org_id = (select swarm_private.current_org_id()));
create policy insert_own_org on public.reference_items for insert to authenticated
  with check (org_id = (select swarm_private.current_org_id()) and created_by = (select auth.uid()));
create policy archive_own_org on public.reference_items for update to authenticated
  using (org_id = (select swarm_private.current_org_id()))
  with check (org_id = (select swarm_private.current_org_id()));

-- Private Storage bucket for photos and videos: 20 MB per file (Supabase Free allows
-- 50 MB per file and 1 GB in total, checked 19 Dec 2026), images and videos only, and
-- each org reads and writes only its own folder. No update or delete from clients.
do $$
begin
  if to_regclass('storage.buckets') is null then
    return; -- local tests without Supabase Storage
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('references', 'references', false, 20971520, array['image/*', 'video/*'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy references_read_own_org on storage.objects for select to authenticated
    using (bucket_id = 'references'
           and (storage.foldername(name))[1] = (select swarm_private.current_org_id())::text)
  $p$;
  execute $p$
    create policy references_upload_own_org on storage.objects for insert to authenticated
    with check (bucket_id = 'references'
                and (storage.foldername(name))[1] = (select swarm_private.current_org_id())::text)
  $p$;
end
$$;
