-- A streak day needs a real try (20% or more), so empty submissions cannot keep a streak alive.
create or replace function public.listening_streak(uid uuid)
returns int language plpgsql stable security definer set search_path = '' as $$
declare d date := public.listening_today(); n int := 0;
begin
  if uid is distinct from auth.uid() and not public.listening_internal() and not public.listening_teaches(uid) then
    return null;
  end if;
  if not exists (select 1 from public.listening_attempts a where a.user_id = uid and a.percent >= 20
                 and (a.submitted_at at time zone 'Asia/Samarkand')::date = d) then
    d := d - 1;
  end if;
  while exists (select 1 from public.listening_attempts a where a.user_id = uid and a.percent >= 20
                and (a.submitted_at at time zone 'Asia/Samarkand')::date = d) loop
    n := n + 1; d := d - 1;
    exit when n > 3650;
  end loop;
  return n;
end $$;
