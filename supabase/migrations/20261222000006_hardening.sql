-- Hardening after Supabase advisors (Dec 22, 2026).
-- 1) Fixed search_path on the three functions that lacked it.
alter function public.set_updated_at() set search_path = public;
alter function public.guard_submission() set search_path = public;
alter function public.ielts_round(numeric) set search_path = public;

-- 2) SECURITY DEFINER helpers: not callable by anonymous visitors.
--    Signed-in users keep EXECUTE on the ones RLS policies call.
revoke execute on function public.current_role_of(uuid) from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_class_member(uuid) from public, anon;
revoke execute on function public.is_class_teacher(uuid) from public, anon;
revoke execute on function public.teacher_can_view(uuid) from public, anon;
grant execute on function public.current_role_of(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_class_member(uuid) to authenticated;
grant execute on function public.is_class_teacher(uuid) to authenticated;
grant execute on function public.teacher_can_view(uuid) to authenticated;
-- Trigger-only function: nobody calls it directly.
revoke execute on function public.roll_up_weakness() from public, anon, authenticated;

-- 3) Evaluate auth.uid() once per query, not once per row.
do $$
declare p record; q text; c text; sql text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check
             from pg_policies where schemaname = 'public'
  loop
    q := replace(p.qual, 'auth.uid()', '( SELECT auth.uid() AS uid)');
    c := replace(p.with_check, 'auth.uid()', '( SELECT auth.uid() AS uid)');
    if q is distinct from p.qual or c is distinct from p.with_check then
      sql := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
      if q is not null then sql := sql || ' using (' || q || ')'; end if;
      if c is not null then sql := sql || ' with check (' || c || ')'; end if;
      execute sql;
    end if;
  end loop;
end $$;

-- 4) Index every foreign key that has no covering index.
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.connamespace = 'public'::regnamespace
       and array_length(c.conkey, 1) = 1
       and not exists (select 1 from pg_index i
                        where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
  loop
    execute format('create index on %s (%I)', r.tbl, r.col);
  end loop;
end $$;
