-- Phase 4: server-side exercise checking, activity logging, class joining.

-- Normalise a free-text answer for comparison.
create or replace function public.norm_answer(p text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(
           regexp_replace(
             lower(trim(translate(coalesce(p, ''), '’‘ʼ`“”', '''''''''""'))),
             '\s+', ' ', 'g'),
           '[\s\.\!\?]+$', '')
$$;

create or replace function public.int_set(p jsonb) returns int[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct v::int order by v::int), '{}')
    from jsonb_array_elements_text(coalesce(p, '[]'::jsonb)) v
$$;

-- Check one exercise item on the server. The answer key never reaches the
-- browser before the learner has answered.
create or replace function public.submit_exercise_answer(p_item uuid, p_answer jsonb, p_seconds int default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  it  public.exercise_items%rowtype;
  ex  public.exercises%rowtype;
  k   public.exercise_item_keys%rowtype;
  frac numeric;
  ok  boolean;
  pts numeric;
  total int; good int; i int;
  ref jsonb;
  tz  text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_answer is null or jsonb_typeof(p_answer) <> 'object' or length(p_answer::text) > 8000 then
    raise exception 'invalid_answer';
  end if;
  select * into it from public.exercise_items where id = p_item;
  if not found then raise exception 'not_found'; end if;
  select * into ex from public.exercises where id = it.exercise_id;
  if ex.status <> 'published' and not public.is_staff() then raise exception 'not_found'; end if;
  select * into k from public.exercise_item_keys where item_id = p_item;
  if not found then raise exception 'not_found'; end if;

  if k.grading = 'ai_rubric' then
    frac := null;                                   -- self-check against the model; AI marking comes later
  elsif k.answer ? 'accept' and p_answer ? 'text' then
    frac := case when exists (select 1 from jsonb_array_elements_text(k.answer->'accept') a
                               where public.norm_answer(a) = public.norm_answer(p_answer->>'text')) then 1 else 0 end;
  elsif k.answer ? 'accept' and p_answer ? 'choice' then
    frac := case when public.int_set(k.answer->'accept') = public.int_set(p_answer->'choice') then 1 else 0 end;
  elsif k.answer ? 'order' and p_answer ? 'order' then
    frac := case when (k.answer->'order') = (p_answer->'order') then 1 else 0 end;
  elsif k.answer ? 'buckets' and p_answer ? 'buckets' then
    total := 0; good := 0;
    for i in 0 .. jsonb_array_length(k.answer->'buckets') - 1 loop
      total := total + jsonb_array_length(k.answer->'buckets'->i);
      good := good + coalesce(array_length(
                (select array_agg(x) from unnest(public.int_set(k.answer->'buckets'->i)) x
                  where x = any(public.int_set(p_answer->'buckets'->i))), 1), 0);
    end loop;
    frac := case when total = 0 then 0 else good::numeric / total end;
  elsif k.answer ? 'pairs' and p_answer ? 'pairs' then
    total := jsonb_array_length(k.answer->'pairs');
    select count(*) into good
      from jsonb_array_elements(k.answer->'pairs') kp
     where exists (select 1 from jsonb_array_elements(p_answer->'pairs') ap where ap = kp);
    frac := case when total = 0 then 0 else good::numeric / total end;
  else
    raise exception 'invalid_answer';
  end if;

  if frac is null then ok := null; pts := null;
  else ok := frac = 1; pts := round(it.max_points * frac, 2);
  end if;

  ref := k.answer - 'rubric_private';
  insert into public.exercise_attempts (user_id, exercise_id, item_id, answer, points, max_points, is_correct, feedback, time_spent_seconds)
  values (uid, ex.id, it.id, p_answer, pts, it.max_points, ok,
          jsonb_build_object('reference', ref, 'explanation_uz', k.explanation_uz, 'explanation_en', k.explanation_en),
          case when p_seconds between 0 and 7200 then p_seconds end);

  insert into public.learning_history (user_id, event_type, ref_table, ref_id, minutes, metadata)
  values (uid, 'exercise_attempted', 'exercise_items', it.id, round(coalesce(least(greatest(p_seconds, 0), 3600), 30) / 60.0, 1),
          jsonb_build_object('correct', ok));
  select timezone into tz from public.profiles where id = uid;
  perform public.touch_daily_streak(uid, (now() at time zone coalesce(tz, 'Asia/Tashkent'))::date);

  return jsonb_build_object('graded', frac is not null, 'is_correct', ok, 'points', pts, 'max_points', it.max_points,
                            'reference', ref, 'explanation_uz', k.explanation_uz, 'explanation_en', k.explanation_en);
end $$;
revoke execute on function public.submit_exercise_answer(uuid, jsonb, int) from public, anon;
grant execute on function public.submit_exercise_answer(uuid, jsonb, int) to authenticated;

-- Log lesson completion and finished submissions, and keep the streak.
create or replace function public.log_lesson_done() returns trigger
language plpgsql security definer set search_path = public as $$
declare tz text;
begin
  if new.completed_at is not null and (tg_op = 'INSERT' or old.completed_at is null) then
    insert into public.learning_history (user_id, event_type, ref_table, ref_id)
    values (new.user_id, 'lesson_completed', 'lessons', new.lesson_id);
    select timezone into tz from public.profiles where id = new.user_id;
    perform public.touch_daily_streak(new.user_id, (now() at time zone coalesce(tz, 'Asia/Tashkent'))::date);
  end if;
  return new;
end $$;
create trigger trg_lesson_done after insert or update of completed_at on public.lesson_progress
  for each row execute function public.log_lesson_done();

create or replace function public.log_submission_done() returns trigger
language plpgsql security definer set search_path = public as $$
declare tz text;
begin
  if new.status = 'submitted' and old.status = 'draft' then
    insert into public.learning_history (user_id, event_type, ref_table, ref_id, minutes, metadata)
    values (new.user_id, 'submission_submitted', 'writing_submissions', new.id,
            round(least(new.time_spent_seconds, 14400) / 60.0, 1),
            jsonb_build_object('task', new.task, 'words', new.word_count));
    select timezone into tz from public.profiles where id = new.user_id;
    perform public.touch_daily_streak(new.user_id, (now() at time zone coalesce(tz, 'Asia/Tashkent'))::date);
  end if;
  return new;
end $$;
create trigger trg_submission_done after update of status on public.writing_submissions
  for each row execute function public.log_submission_done();

revoke execute on function public.log_lesson_done() from public, anon, authenticated;
revoke execute on function public.log_submission_done() from public, anon, authenticated;

-- A learner joins a class with the teacher's join code.
create or replace function public.join_class(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.classes%rowtype; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into c from public.classes where join_code = upper(trim(p_code));
  if not found then raise exception 'not_found'; end if;
  insert into public.class_members (class_id, student_id) values (c.id, uid) on conflict do nothing;
  return c.name;
end $$;
revoke execute on function public.join_class(text) from public, anon;
grant execute on function public.join_class(text) to authenticated;
