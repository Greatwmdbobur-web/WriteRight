-- 005_invites.sql — invite-only access (decision 3, accepted 2026-12-21).
-- A new account is created only if an unused, unexpired invite matches the e-mail address
-- or the invite code passed in the sign-up metadata. This is enforced in the database, so it
-- also covers Google sign-in. The invite decides the starting role and, optionally, a class.

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  email       text check (email is null or email = lower(email)),
  code        text not null unique default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10)),
  role        user_role not null default 'student',
  class_id    uuid references public.classes(id) on delete set null,
  note        text,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days',
  used_at     timestamptz,
  used_by     uuid references auth.users(id) on delete set null
);
create index invites_email_open on public.invites (email) where used_at is null;

alter table public.invites enable row level security;
revoke all on public.invites from anon;

-- Admins manage every invite.
create policy invites_admin_all on public.invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Teachers may create and see student invites for their own classes.
create policy invites_teacher_select on public.invites for select to authenticated
  using (created_by = auth.uid() and public.is_staff());
create policy invites_teacher_insert on public.invites for insert to authenticated
  with check (
    public.is_staff()
    and created_by = auth.uid()
    and role = 'student'
    and (class_id is null or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()))
  );

-- New auth user -> check invite, then profile, preferences, streak (replaces the 001 version).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  inv  public.invites%rowtype;
  code_in text := upper(nullif(trim(meta->>'invite_code'), ''));
begin
  select * into inv from public.invites i
   where i.used_at is null and i.expires_at > now()
     and ((i.email is not null and i.email = lower(new.email))
          or (code_in is not null and i.code = code_in and (i.email is null or i.email = lower(new.email))))
   order by i.created_at
   limit 1
   for update;

  if not found then
    raise exception 'invite_required' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, full_name, role, target_exam, current_cefr, target_cefr, target_ielts_band, interface_language)
  values (
    new.id,
    left(coalesce(nullif(trim(meta->>'full_name'), ''), nullif(trim(meta->>'name'), ''), split_part(coalesce(new.email, 'user'), '@', 1)), 120),
    inv.role,
    case when meta->>'target_exam' in ('ielts_academic', 'multilevel') then (meta->>'target_exam')::exam_system end,
    case when meta->>'current_cefr' in ('below_a1','a1','a2','b1','b2','c1','c2') then (meta->>'current_cefr')::cefr_level end,
    case when meta->>'target_cefr' in ('below_a1','a1','a2','b1','b2','c1','c2') then (meta->>'target_cefr')::cefr_level end,
    case when (meta->>'target_ielts_band') ~ '^[0-9](\.[05])?$' then (meta->>'target_ielts_band')::numeric end,
    case when meta->>'interface_language' = 'en' then 'en'::ui_language else 'uz'::ui_language end
  );
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.daily_streaks (user_id) values (new.id);

  update public.invites set used_at = now(), used_by = new.id where id = inv.id;
  if inv.class_id is not null then
    insert into public.class_members (class_id, student_id) values (inv.class_id, new.id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
