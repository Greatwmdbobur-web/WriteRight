-- Open sign-up (Dec 22, 2026, at Bobur's request).
-- Anyone can register by email or Google and becomes a student.
-- An open invite for the same email (admin, teacher, or a class) still applies its role and class.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  inv  public.invites%rowtype;
  code_in text := upper(nullif(trim(meta->>'invite_code'), ''));
  has_inv boolean;
begin
  select * into inv from public.invites i
   where i.used_at is null and i.expires_at > now()
     and ((i.email is not null and i.email = lower(new.email))
          or (code_in is not null and i.code = code_in and (i.email is null or i.email = lower(new.email))))
   order by i.created_at
   limit 1
   for update;
  has_inv := found;
  insert into public.profiles (id, full_name, role, target_exam, current_cefr, target_cefr, target_ielts_band, interface_language)
  values (
    new.id,
    left(coalesce(nullif(trim(meta->>'full_name'), ''), nullif(trim(meta->>'name'), ''), split_part(coalesce(new.email, 'user'), '@', 1)), 120),
    case when has_inv then inv.role else 'student'::user_role end,
    case when meta->>'target_exam' in ('ielts_academic', 'multilevel') then (meta->>'target_exam')::exam_system end,
    case when meta->>'current_cefr' in ('below_a1','a1','a2','b1','b2','c1','c2') then (meta->>'current_cefr')::cefr_level end,
    case when meta->>'target_cefr' in ('below_a1','a1','a2','b1','b2','c1','c2') then (meta->>'target_cefr')::cefr_level end,
    case when (meta->>'target_ielts_band') ~ '^[0-9](\.[05])?$' then (meta->>'target_ielts_band')::numeric end,
    case when meta->>'interface_language' = 'en' then 'en'::ui_language else 'uz'::ui_language end
  );
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.daily_streaks (user_id) values (new.id);
  if has_inv then
    update public.invites set used_at = now(), used_by = new.id where id = inv.id;
    if inv.class_id is not null then
      insert into public.class_members (class_id, student_id) values (inv.class_id, new.id) on conflict do nothing;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
