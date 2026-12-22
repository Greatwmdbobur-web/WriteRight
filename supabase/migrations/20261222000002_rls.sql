-- =====================================================================
-- Row-level security. Rule of thumb:
--   learner data  -> owner only (+ admin; + teacher where the student opted in)
--   content       -> everyone signed in reads PUBLISHED rows; staff read all; admin writes
--   AI output     -> owner reads; only the server (service_role, bypasses RLS) writes
-- anon gets nothing.
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','user_preferences','learning_goals','exam_specs','score_conversions',
    'grammar_topics','lessons','vocab_entries','exercises','exercise_items','exercise_item_keys',
    'questions','model_answers','lesson_progress','exercise_attempts','exam_sessions',
    'writing_submissions','submission_drafts','assessment_results','criterion_scores',
    'requirement_checks','sentence_corrections','vocabulary_records','grammar_weaknesses',
    'daily_tasks','learning_history','daily_streaks','weekly_progress','achievements',
    'user_achievements','tutor_sessions','tutor_messages','ai_usage','classes','class_members']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.teacher_can_view(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- insert happens in handle_new_user(); delete via auth user deletion (cascade)

-- ---------- preferences, goals (owner full control) ----------
create policy prefs_owner on public.user_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy goals_owner on public.learning_goals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- content: read published, admin writes ----------
do $$
declare t text;
begin
  foreach t in array array['exam_specs','grammar_topics','lessons','vocab_entries','exercises','questions','model_answers']
  loop
    execute format($f$create policy %1$s_read on public.%1$I for select to authenticated
                      using (status = 'published' or public.is_staff())$f$, t);
    execute format($f$create policy %1$s_admin_write on public.%1$I for all to authenticated
                      using (public.is_admin()) with check (public.is_admin())$f$, t);
  end loop;
end $$;

create policy score_conversions_read on public.score_conversions for select to authenticated using (true);
create policy score_conversions_admin on public.score_conversions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy achievements_read on public.achievements for select to authenticated using (true);
create policy achievements_admin on public.achievements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Items are visible when their exercise is visible.
create policy exercise_items_read on public.exercise_items for select to authenticated
  using (exists (select 1 from public.exercises e
                  where e.id = exercise_id and (e.status = 'published' or public.is_staff())));
create policy exercise_items_admin on public.exercise_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Keys: admin only. Learners get explanations through the server after an attempt.
create policy exercise_keys_admin on public.exercise_item_keys for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- learner-owned, learner-writable ----------
create policy lesson_progress_owner on public.lesson_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Attempts: learner inserts the answer; grading fields are filled by the server.
create policy attempts_select on public.exercise_attempts for select to authenticated
  using (user_id = auth.uid());
create policy attempts_insert on public.exercise_attempts for insert to authenticated
  with check (user_id = auth.uid() and points is null and is_correct is null and feedback is null);

create policy sessions_select on public.exam_sessions for select to authenticated
  using (user_id = auth.uid() or public.teacher_can_view(user_id) or public.is_admin());
create policy sessions_insert on public.exam_sessions for insert to authenticated
  with check (user_id = auth.uid() and ml_raw_total is null and ml_scaled_75 is null and ielts_writing_band is null);

create policy submissions_select on public.writing_submissions for select to authenticated
  using (user_id = auth.uid() or public.teacher_can_view(user_id) or public.is_admin());
create policy submissions_insert on public.writing_submissions for insert to authenticated
  with check (user_id = auth.uid() and status = 'draft');
create policy submissions_update on public.writing_submissions for update to authenticated
  using (user_id = auth.uid() and status = 'draft')
  with check (user_id = auth.uid() and status in ('draft', 'submitted'));
create policy submissions_delete on public.writing_submissions for delete to authenticated
  using (user_id = auth.uid());

create policy drafts_owner_select on public.submission_drafts for select to authenticated
  using (user_id = auth.uid());
create policy drafts_owner_insert on public.submission_drafts for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.writing_submissions s
                           where s.id = submission_id and s.user_id = auth.uid() and s.status = 'draft'));

create policy vocab_records_owner on public.vocabulary_records for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy daily_tasks_select on public.daily_tasks for select to authenticated
  using (user_id = auth.uid());
create policy daily_tasks_update on public.daily_tasks for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy tutor_sessions_select on public.tutor_sessions for select to authenticated
  using (user_id = auth.uid());
create policy tutor_messages_select on public.tutor_messages for select to authenticated
  using (user_id = auth.uid());

-- ---------- learner-owned, server-written (read-only for the learner) ----------
do $$
declare t text;
begin
  foreach t in array array['assessment_results','criterion_scores','requirement_checks','sentence_corrections']
  loop
    execute format($f$create policy %1$s_read on public.%1$I for select to authenticated
                      using (user_id = auth.uid() or public.teacher_can_view(user_id) or public.is_admin())$f$, t);
  end loop;
  foreach t in array array['grammar_weaknesses','learning_history','daily_streaks','weekly_progress','user_achievements','ai_usage']
  loop
    execute format($f$create policy %1$s_read on public.%1$I for select to authenticated
                      using (user_id = auth.uid() or public.is_admin())$f$, t);
  end loop;
end $$;

-- ---------- classes (optional) ----------
-- SECURITY DEFINER helpers avoid classes <-> class_members policy recursion.
create or replace function public.is_class_member(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.class_members where class_id = p_class and student_id = auth.uid())
$$;
create or replace function public.is_class_teacher(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where id = p_class and teacher_id = auth.uid())
$$;

create policy classes_teacher on public.classes for all to authenticated
  using (teacher_id = auth.uid() or public.is_admin())
  with check (teacher_id = auth.uid() and public.current_role_of(auth.uid()) in ('teacher', 'admin'));
create policy classes_member_read on public.classes for select to authenticated
  using (public.is_class_member(id));
create policy class_members_read on public.class_members for select to authenticated
  using (student_id = auth.uid() or public.is_class_teacher(class_id));
create policy class_members_leave on public.class_members for delete to authenticated
  using (student_id = auth.uid() or public.is_class_teacher(class_id));
-- joining by code goes through the server (looks up join_code with service_role).

-- ---------- functions: who may call what ----------
revoke execute on function public.touch_daily_streak(uuid, date) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.ml_writing_scaled(numeric, text) to authenticated;
grant execute on function public.ielts_round(numeric) to authenticated;
