-- 0002 — lock down Supabase's auto-RLS helper.
-- Projects created with "auto-enable RLS" get public.rls_auto_enable(), an event-trigger
-- function (SECURITY DEFINER) that turns RLS on for every new public table. Keep the
-- trigger; just stop client roles from reaching it through /rest/v1/rpc (lints 0028/0029).
-- Conditional, so a project created without that option still migrates cleanly.
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
