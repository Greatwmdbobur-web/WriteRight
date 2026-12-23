-- Leaderboard of students (WriteRight has no leaderboard privacy setting yet).
create or replace function public.listening_leaderboard(p_period text default 'week', p_class bigint default null)
returns table (user_id uuid, full_name text, group_name text, points bigint, rank bigint)
language sql stable security definer set search_path = '' as $$
  select p.user_id, pr.full_name, ''::text as group_name, sum(p.amount)::bigint as points,
         rank() over (order by sum(p.amount) desc) as rank
  from public.listening_points p
  join public.profiles pr on pr.id = p.user_id and pr.role::text = 'student'
  where auth.uid() is not null
    and (p_class is null or (public.listening_in_class(p_class) and exists (
           select 1 from public.listening_class_members m where m.class_id = p_class and m.user_id = p.user_id)))
    and case p_period
          when 'week' then (p.created_at at time zone 'Asia/Samarkand')::date >= public.listening_week_start(public.listening_today())
          when 'month' then date_trunc('month', p.created_at at time zone 'Asia/Samarkand') = date_trunc('month', now() at time zone 'Asia/Samarkand')
          else true end
  group by p.user_id, pr.full_name
  order by points desc
  limit 50
$$;

-- Points only for real attempts.
create or replace function public.listening_submit(p_lesson bigint, p_mode text, p_responses jsonb,
                                                   p_listened_sec int default 0, p_assignment bigint default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  l public.listening_lessons;
  q record;
  g jsonb;
  v_results jsonb := '{}'::jsonb;
  v_score numeric := 0;
  v_max numeric := 0;
  v_percent numeric := 0;
  v_id bigint;
  v_prev_best numeric;
  v_points int := 0;
  v_streak int;
  v_today date := public.listening_today();
  v_badges text[];
  v_done_before boolean;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  if not public.listening_can_write(uid) then raise exception 'Your account cannot submit answers right now.'; end if;
  perform set_config('listening.internal', 'on', true);
  select * into l from public.listening_lessons where id = p_lesson and (status = 'published' or public.listening_is_staff(uid));
  if not found then raise exception 'Lesson not found.'; end if;
  if p_mode not in ('practice','exam','intensive') then raise exception 'Unknown mode.'; end if;
  if jsonb_typeof(coalesce(p_responses, 'null'::jsonb)) <> 'object' or length(p_responses::text) > 100000 then
    raise exception 'Answers could not be read.';
  end if;
  if exists (select 1 from public.listening_attempts a where a.user_id = uid and a.lesson_id = p_lesson
             and a.submitted_at > now() - interval '5 seconds') then
    raise exception 'Please wait a moment before submitting again.';
  end if;
  if p_assignment is not null and not exists (
       select 1 from public.listening_assignments s where s.id = p_assignment and s.lesson_id = p_lesson
       and public.listening_in_class(s.class_id, uid)) then
    p_assignment := null;
  end if;

  select max(a.percent) into v_prev_best from public.listening_attempts a where a.user_id = uid and a.lesson_id = p_lesson;
  v_done_before := exists (select 1 from public.listening_points p where p.user_id = uid and p.reason = 'lesson_complete' and p.ref = p_lesson::text);

  for q in
    select qq.id, qq.type, qq.points, k.answer, k.explanation, k.case_sensitive
    from public.listening_questions qq
    join public.listening_answer_keys k on k.question_id = qq.id
    where qq.lesson_id = p_lesson order by qq.position, qq.id
  loop
    g := public.listening_grade(q.type, q.answer, q.case_sensitive, q.points, p_responses -> (q.id::text));
    v_score := v_score + (g ->> 'earned')::numeric;
    v_max := v_max + (g ->> 'max')::numeric;
    v_results := v_results || jsonb_build_object(q.id::text,
      g || jsonb_build_object('answer', q.answer, 'explanation', q.explanation));
  end loop;
  v_percent := case when v_max > 0 then round(100 * v_score / v_max, 2) else 0 end;

  insert into public.listening_attempts (user_id, lesson_id, assignment_id, mode, responses, results, score, max_score, percent, listened_sec)
  values (uid, p_lesson, p_assignment, p_mode, p_responses, v_results, v_score, v_max, v_percent,
          least(greatest(coalesce(p_listened_sec, 0), 0), 14400))
  returning id into v_id;
  delete from public.listening_progress where user_id = uid and lesson_id = p_lesson;

  -- Points: each thing pays once (see the unique key on listening_points).
  -- A completion pays only for a real try (20% or more), and only once per lesson;
  -- an empty or random submission earns nothing.
  if not v_done_before and v_percent >= 20 then
    v_points := v_points + public.listening_award(uid, 10 + floor(v_percent / 10)::int, 'lesson_complete', p_lesson::text);
  elsif v_done_before and v_percent >= v_prev_best + 10 then
    v_points := v_points + public.listening_award(uid, 5, 'improvement', p_lesson || ':' || floor(v_percent / 10)::int);
  end if;
  if l.level in ('C1','C2') and v_percent >= 70 then
    v_points := v_points + public.listening_award(uid, 10, 'difficult', p_lesson::text);
  end if;
  if p_lesson = public.listening_daily_lesson() and v_percent >= 50 then
    v_points := v_points + public.listening_award(uid, 15, 'daily', to_char(v_today, 'YYYY-MM-DD'));
  end if;
  v_streak := public.listening_streak(uid);
  if v_streak >= 7 then
    v_points := v_points + public.listening_award(uid, 20, 'streak', '7:' || to_char(v_today - (v_streak - 1), 'YYYY-MM-DD'));
  end if;
  if v_streak >= 30 then
    v_points := v_points + public.listening_award(uid, 50, 'streak', '30:' || to_char(v_today - (v_streak - 1), 'YYYY-MM-DD'));
  end if;
  v_badges := public.listening_check_badges(uid);

  return jsonb_build_object('attempt_id', v_id, 'score', v_score, 'max', v_max, 'percent', v_percent,
    'results', v_results, 'points', v_points, 'badges', to_jsonb(v_badges), 'streak', v_streak,
    'first', v_prev_best is null, 'previous_best', v_prev_best);
end $$;

