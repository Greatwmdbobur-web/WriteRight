-- Names of listening class members for their teacher. WriteRight's profiles policy only shows
-- a profile to its owner, admins and WriteRight class teachers, so listening uses these helpers.
create or replace function public.listening_class_roster(p_class bigint)
returns table (user_id uuid, full_name text, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.full_name, m.joined_at
  from public.listening_class_members m join public.profiles p on p.id = m.user_id
  where m.class_id = p_class
    and exists (select 1 from public.listening_classes c where c.id = p_class
                and (c.teacher_id = auth.uid() or public.listening_is_admin()))
  order by p.full_name
$$;

create or replace function public.listening_person_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select p.full_name from public.profiles p
  where p.id = p_user and (p_user = auth.uid() or public.listening_teaches(p_user))
$$;
