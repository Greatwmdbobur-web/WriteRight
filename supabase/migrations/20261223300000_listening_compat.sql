-- Listening Academy inside WriteRight: small helpers the listening_* functions use.
-- They take an explicit user id (WriteRight's is_staff()/is_admin() read auth.uid() only).

create or replace function public.listening_is_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role::text in ('teacher', 'admin') from public.profiles p where p.id = uid), false)
$$;

create or replace function public.listening_is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role::text = 'admin' from public.profiles p where p.id = uid), false)
$$;

-- Every signed-in WriteRight member with a profile may submit and join classes.
create or replace function public.listening_can_write(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select uid is not null and exists (select 1 from public.profiles p where p.id = uid)
$$;

create or replace function public.listening_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
