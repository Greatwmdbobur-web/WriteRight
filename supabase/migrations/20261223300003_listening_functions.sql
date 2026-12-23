-- Listening Academy (WriteRight), part 3: grading, points, badges, stats and the
-- functions staff use to write content. Every write goes through a function.

-- Internal functions refuse to run unless a Listening function set this flag in the
-- same transaction (a client cannot set it: pg_catalog is not exposed by the API).
create or replace function public.listening_internal()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(current_setting('listening.internal', true), '') = 'on'
$$;

-- Students may only mark their notifications as read.
create or replace function public.listening_notifications_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.listening_internal() then
    new.user_id := old.user_id; new.kind := old.kind; new.body := old.body;
    new.link := old.link; new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger listening_notifications_guard before update on public.listening_notifications
for each row execute function public.listening_notifications_guard();

-- Saved words: a new word starts in box 0, and only listening_review_word() moves it.
create or replace function public.listening_saved_words_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.listening_vocab v where v.id = new.vocab_id and v.approved
                   and exists (select 1 from public.listening_lessons l where l.id = v.lesson_id
                               and (l.status = 'published' or public.listening_is_staff()))) then
      raise exception 'This word cannot be saved.';
    end if;
    if not public.listening_internal() then
      new.box := 0; new.reviews := 0; new.due_at := now(); new.created_at := now();
    end if;
  elsif not public.listening_internal() then
    new.user_id := old.user_id; new.vocab_id := old.vocab_id; new.box := old.box;
    new.reviews := old.reviews; new.due_at := old.due_at; new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger listening_saved_words_guard before insert or update on public.listening_saved_words
for each row execute function public.listening_saved_words_guard();

-- Text helpers ------------------------------------------------------------------
create or replace function public.listening_norm(p text, p_cs boolean default false)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
           regexp_replace(
             btrim(case when p_cs then translate(coalesce(p, ''), '’‘“”', '''''""')
                        else lower(translate(coalesce(p, ''), '’‘“”', '''''""')) end),
             '\s+', ' ', 'g'),
           '^[\s"''.,;:!?()]+|[\s"''.,;:!?()]+$', '', 'g')
$$;

create or replace function public.listening_words(p text)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(w order by ord), '{}'::text[]) from (
    select regexp_replace(lower(translate(t, '’‘', '''''')), '[^a-z0-9'']', '', 'g') as w, ord
    from regexp_split_to_table(left(coalesce(p, ''), 6000), '\s+') with ordinality as x(t, ord)
  ) s where w <> ''
$$;

-- Longest common subsequence of two word lists (dictation accuracy).
create or replace function public.listening_lcs(a text[], b text[])
returns int language plpgsql immutable set search_path = '' as $$
declare
  n int := least(coalesce(array_length(a, 1), 0), 400);
  m int := least(coalesce(array_length(b, 1), 0), 400);
  prev int[]; cur int[]; i int; j int;
begin
  if n = 0 or m = 0 then return 0; end if;
  prev := array_fill(0, array[m + 1]);
  for i in 1..n loop
    cur := array_fill(0, array[m + 1]);
    for j in 1..m loop
      if a[i] = b[j] then cur[j + 1] := prev[j] + 1;
      else cur[j + 1] := greatest(prev[j + 1], cur[j]); end if;
    end loop;
    prev := cur;
  end loop;
  return prev[m + 1];
end $$;

create or replace function public.listening_json_texts(p jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select case jsonb_typeof(p)
    when 'array' then coalesce((select array_agg(x order by x) from jsonb_array_elements_text(p) x), '{}'::text[])
    when 'string' then array[p #>> '{}']
    when 'number' then array[p #>> '{}']
    else '{}'::text[] end
$$;

-- Grades one question. Returns {"earned":n,"max":n,"items":{id:{"ok":bool,...}}}.
create or replace function public.listening_grade(p_type text, p_answer jsonb, p_cs boolean, p_points numeric, p_resp jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  v_kind text;
  v_items jsonb := '{}'::jsonb;
  v_earned numeric := 0;
  v_max numeric := 0;
  k text; v jsonb; given text[]; correct text[]; ok boolean; g text;
  i int; n int; ref text[]; got text[]; lcs int; acc numeric;
begin
  v_kind := case
    when p_type in ('multiple_choice','true_false_not_given','matching_speakers','matching_information',
                    'matching_headings','speaker_attitude','multiple_matching') then 'choice'
    when p_type in ('gap_fill','sentence_completion','note_completion','summary_completion',
                    'short_answer','number_recognition') then 'text'
    when p_type = 'ordering' then 'order'
    when p_type = 'dictation' then 'dictation' end;
  p_resp := coalesce(p_resp, '{}'::jsonb);

  if v_kind = 'choice' then
    for k, v in select * from jsonb_each(coalesce(p_answer -> 'items', '{}'::jsonb)) loop
      correct := public.listening_json_texts(v);
      given := public.listening_json_texts(case when jsonb_typeof(p_resp) = 'object' then p_resp -> k else null end);
      ok := cardinality(given) > 0 and given = correct;
      v_max := v_max + p_points;
      if ok then v_earned := v_earned + p_points; end if;
      v_items := v_items || jsonb_build_object(k, jsonb_build_object('ok', ok, 'given', to_jsonb(given), 'correct', to_jsonb(correct)));
    end loop;

  elsif v_kind = 'text' then
    for k, v in select * from jsonb_each(coalesce(p_answer -> 'items', '{}'::jsonb)) loop
      g := case when jsonb_typeof(p_resp) = 'object' then left(coalesce(p_resp ->> k, ''), 300) else '' end;
      correct := public.listening_json_texts(v);
      ok := public.listening_norm(g, p_cs) <> ''
            and exists (select 1 from unnest(correct) c where public.listening_norm(c, p_cs) = public.listening_norm(g, p_cs));
      v_max := v_max + p_points;
      if ok then v_earned := v_earned + p_points; end if;
      v_items := v_items || jsonb_build_object(k, jsonb_build_object('ok', ok, 'given', g, 'correct', to_jsonb(correct)));
    end loop;

  elsif v_kind = 'order' then
    correct := coalesce((select array_agg(x order by o) from jsonb_array_elements_text(p_answer -> 'order') with ordinality as t(x, o)), '{}'::text[]);
    given := coalesce((select array_agg(x order by o) from jsonb_array_elements_text(
               case when jsonb_typeof(p_resp -> 'order') = 'array' then p_resp -> 'order' else '[]'::jsonb end) with ordinality as t(x, o)), '{}'::text[]);
    n := coalesce(array_length(correct, 1), 0);
    for i in 1..n loop
      ok := i <= coalesce(array_length(given, 1), 0) and given[i] = correct[i];
      v_max := v_max + p_points;
      if ok then v_earned := v_earned + p_points; end if;
      v_items := v_items || jsonb_build_object(correct[i], jsonb_build_object('ok', ok, 'position', i));
    end loop;

  elsif v_kind = 'dictation' then
    ref := public.listening_words(p_answer ->> 'text');
    g := left(coalesce(p_resp ->> 'text', ''), 6000);
    got := public.listening_words(g);
    lcs := public.listening_lcs(ref, got);
    acc := case when coalesce(array_length(ref, 1), 0) = 0 then 0
                else round((2.0 * lcs) / (array_length(ref, 1) + coalesce(array_length(got, 1), 0)), 4) end;
    v_max := p_points;
    v_earned := round(p_points * acc, 2);
    v_items := jsonb_build_object('text', jsonb_build_object('ok', acc >= 0.95, 'accuracy', acc, 'given', g,
                 'matched', lcs, 'reference_words', coalesce(array_length(ref, 1), 0)));
  end if;

  return jsonb_build_object('earned', v_earned, 'max', v_max, 'items', v_items);
end $$;

-- Dates and streaks (Uzbekistan time) ------------------------------------------------------
create or replace function public.listening_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Samarkand')::date
$$;

create or replace function public.listening_streak(uid uuid)
returns int language plpgsql stable security definer set search_path = '' as $$
declare d date := public.listening_today(); n int := 0;
begin
  if uid is distinct from auth.uid() and not public.listening_internal() and not public.listening_teaches(uid) then
    return null;
  end if;
  if not exists (select 1 from public.listening_attempts a where a.user_id = uid
                 and (a.submitted_at at time zone 'Asia/Samarkand')::date = d) then
    d := d - 1;
  end if;
  while exists (select 1 from public.listening_attempts a where a.user_id = uid
                and (a.submitted_at at time zone 'Asia/Samarkand')::date = d) loop
    n := n + 1; d := d - 1;
    exit when n > 3650;
  end loop;
  return n;
end $$;

create or replace function public.listening_daily_lesson()
returns bigint language sql stable security definer set search_path = '' as $$
  with pool as (
    select id, row_number() over (order by id) - 1 as rn, count(*) over () as cnt
    from public.listening_lessons
    where status = 'published' and duration_band in ('short','medium') and exam is null
  )
  select id from pool
  where rn = (public.listening_today() - date '2026-01-01') % greatest(cnt, 1)
  limit 1
$$;

-- Points and badges --------------------------------------------------------------------
create or replace function public.listening_award(uid uuid, p_amount int, p_reason text, p_ref text)
returns int language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if not public.listening_internal() then raise exception 'Not allowed.'; end if;
  insert into public.listening_points (user_id, amount, reason, ref)
  values (uid, p_amount, p_reason, p_ref)
  on conflict (user_id, reason, ref) do nothing
  returning amount into v;
  return coalesce(v, 0);
end $$;

create or replace function public.listening_week_start(d date)
returns date language sql immutable set search_path = '' as $$
  select d - ((extract(isodow from d)::int) - 1)
$$;

create or replace function public.listening_check_badges(uid uuid)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  earned text[] := '{}';
  c text;
  last_week date := public.listening_week_start(public.listening_today()) - 7;
begin
  if not public.listening_internal() then raise exception 'Not allowed.'; end if;
  for c in
    select b.code from public.listening_badges b
    where not exists (select 1 from public.listening_user_badges u where u.user_id = uid and u.code = b.code)
      and case b.code
        when 'first_listening' then exists (select 1 from public.listening_attempts a where a.user_id = uid and a.percent >= 20)
        when 'ten_lessons' then (select count(distinct a.lesson_id) from public.listening_attempts a where a.user_id = uid and a.percent >= 20) >= 10
        when 'listening_explorer' then (select count(distinct lc.category) from public.listening_attempts a
                 join public.listening_lesson_categories lc on lc.lesson_id = a.lesson_id where a.user_id = uid and a.percent >= 20) >= 5
        when 'vocabulary_master' then (select count(*) from public.listening_saved_words w where w.user_id = uid and w.box >= 3) >= 25
        when 'dictation_expert' then (select count(distinct a.lesson_id) from public.listening_attempts a
                 join public.listening_lessons l on l.id = a.lesson_id
                 where a.user_id = uid and l.content_type = 'dictation' and a.percent >= 80) >= 3
        when 'accent_explorer' then (select count(distinct l.accent) from public.listening_attempts a
                 join public.listening_lessons l on l.id = a.lesson_id where a.user_id = uid and a.percent >= 20 and l.accent <> 'mixed') >= 2
        when 'academic_listener' then (select count(distinct a.lesson_id) from public.listening_attempts a
                 join public.listening_lessons l on l.id = a.lesson_id
                 where a.user_id = uid and l.content_type = 'lecture' and a.percent >= 70) >= 3
        when 'streak_30' then public.listening_streak(uid) >= 30
        when 'weekly_champion' then uid = (
                 select p.user_id from public.listening_points p join public.profiles pr on pr.id = p.user_id
                 where pr.role::text = 'student'
                   and (p.created_at at time zone 'Asia/Samarkand')::date between last_week and last_week + 6
                 group by p.user_id order by sum(p.amount) desc, min(p.created_at) limit 1)
        else false end
  loop
    insert into public.listening_user_badges (user_id, code) values (uid, c) on conflict do nothing;
    insert into public.listening_notifications (user_id, kind, body, link)
    select uid, 'badge', 'New badge: ' || b.name, '/listening/progress' from public.listening_badges b where b.code = c;
    perform public.listening_award(uid, 10, 'badge', c);
    earned := earned || c;
  end loop;
  return earned;
end $$;

-- Submitting an attempt -------------------------------------------------------------------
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
  if v_prev_best is null then
    v_points := v_points + public.listening_award(uid, 10 + floor(v_percent / 10)::int, 'lesson_complete', p_lesson::text);
  elsif v_percent >= v_prev_best + 10 then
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

-- Vocabulary review (Leitner boxes) -----------------------------------------------------
create or replace function public.listening_review_word(p_vocab bigint, p_knew boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); w public.listening_saved_words; v_box int; v_pts int := 0;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  perform set_config('listening.internal', 'on', true);
  select * into w from public.listening_saved_words where user_id = uid and vocab_id = p_vocab;
  if not found then raise exception 'Save the word first.'; end if;
  v_box := case when p_knew then least(w.box + 1, 5) else 1 end;
  update public.listening_saved_words set box = v_box, reviews = reviews + 1,
    due_at = now() + case v_box when 1 then interval '10 minutes' when 2 then interval '1 day' when 3 then interval '3 days'
                                when 4 then interval '7 days' else interval '21 days' end
  where user_id = uid and vocab_id = p_vocab;
  if v_box >= 3 then v_pts := public.listening_award(uid, 1, 'vocab', p_vocab::text); end if;
  perform public.listening_check_badges(uid);
  return jsonb_build_object('box', v_box, 'points', v_pts);
end $$;

-- Stats ----------------------------------------------------------------------------------
create or replace function public.listening_my_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r jsonb; v_level text;
begin
  if uid is null then return null; end if;
  -- Estimated learning level: the highest level with at least 2 lessons averaging 70% or more.
  select lv into v_level from (
    select l.level as lv, avg(best) as av, count(*) as n from (
      select a.lesson_id, max(a.percent) as best from public.listening_attempts a where a.user_id = uid group by a.lesson_id
    ) b join public.listening_lessons l on l.id = b.lesson_id group by l.level
  ) x where n >= 2 and av >= 70 order by lv desc limit 1;

  select jsonb_build_object(
    'attempts', (select count(*) from public.listening_attempts where user_id = uid),
    'lessons', (select count(distinct lesson_id) from public.listening_attempts where user_id = uid),
    'minutes', (select coalesce(round(sum(listened_sec) / 60.0), 0) from public.listening_attempts where user_id = uid),
    'average', (select coalesce(round(avg(percent)), 0) from public.listening_attempts where user_id = uid),
    'streak', public.listening_streak(uid),
    'points', (select coalesce(sum(amount), 0) from public.listening_points where user_id = uid),
    'points_week', (select coalesce(sum(amount), 0) from public.listening_points where user_id = uid
                    and (created_at at time zone 'Asia/Samarkand')::date >= public.listening_week_start(public.listening_today())),
    'words_saved', (select count(*) from public.listening_saved_words where user_id = uid),
    'words_learned', (select count(*) from public.listening_saved_words where user_id = uid and box >= 3),
    'words_due', (select count(*) from public.listening_saved_words where user_id = uid and due_at <= now()),
    'estimated_level', v_level,
    'daily_lesson', public.listening_daily_lesson(),
    'daily_done', exists (select 1 from public.listening_attempts a where a.user_id = uid
                   and a.lesson_id = public.listening_daily_lesson()
                   and (a.submitted_at at time zone 'Asia/Samarkand')::date = public.listening_today())
  ) into r;
  return r;
end $$;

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

create or replace function public.listening_admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.listening_is_admin() then raise exception 'Admins only.'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'students', (select count(*) from public.profiles where role::text = 'student'),
    'active_students', (select count(distinct a.user_id) from public.listening_attempts a
                        join public.profiles p on p.id = a.user_id and p.role::text = 'student'
                        where a.submitted_at > now() - interval '7 days'),
    'published', (select count(*) from public.listening_lessons where status = 'published'),
    'lessons', (select count(*) from public.listening_lessons),
    'attempts', (select count(*) from public.listening_attempts),
    'minutes', (select coalesce(round(sum(listened_sec) / 60.0), 0) from public.listening_attempts),
    'categories', coalesce((select jsonb_agg(x order by x.n desc) from (
        select c.name, count(*) as n from public.listening_attempts a
        join public.listening_lesson_categories lc on lc.lesson_id = a.lesson_id
        join public.listening_categories c on c.slug = lc.category group by c.name order by n desc limit 8) x), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(x order by x.d) from (
        select (submitted_at at time zone 'Asia/Samarkand')::date as d, count(*) as n
        from public.listening_attempts where submitted_at > now() - interval '30 days' group by 1) x), '[]'::jsonb)
  );
end $$;

-- Question-level statistics for one lesson (aggregated, no names).
create or replace function public.listening_question_stats(p_lesson bigint)
returns table (question_id bigint, attempts bigint, earned numeric, max numeric)
language sql stable security definer set search_path = '' as $$
  select (r.key)::bigint, count(*), sum((r.value ->> 'earned')::numeric), sum((r.value ->> 'max')::numeric)
  from public.listening_attempts a, jsonb_each(a.results) r
  where a.lesson_id = p_lesson
    and (public.listening_is_admin() or exists (select 1 from public.listening_lessons l where l.id = p_lesson and l.created_by = auth.uid())
         or public.listening_teaches(a.user_id))
  group by r.key
$$;


-- How many different learners finished each published lesson (for "popular" sorting).
create or replace function public.listening_popularity()
returns table (lesson_id bigint, n bigint) language sql stable security definer set search_path = '' as $$
  select a.lesson_id, count(distinct a.user_id) from public.listening_attempts a
  join public.listening_lessons l on l.id = a.lesson_id and l.status = 'published'
  where auth.uid() is not null group by a.lesson_id
$$;

-- The signed-in learner's results by question type, by category and by week.
create or replace function public.listening_my_breakdown()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'types', coalesce((select jsonb_agg(t) from (
        select q.type, sum((r.value ->> 'earned')::numeric) as earned, sum((r.value ->> 'max')::numeric) as max
        from public.listening_attempts a, jsonb_each(a.results) r
        join public.listening_questions q on q.id = (r.key)::bigint
        where a.user_id = auth.uid() group by q.type) t), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(c) from (
        select lc.category, round(avg(b.best)) as avg, count(*) as n from (
          select lesson_id, max(percent) as best from public.listening_attempts where user_id = auth.uid() group by lesson_id) b
        join public.listening_lesson_categories lc on lc.lesson_id = b.lesson_id group by lc.category) c), '[]'::jsonb),
    'weeks', coalesce((select jsonb_agg(w order by w.week) from (
        select public.listening_week_start((submitted_at at time zone 'Asia/Samarkand')::date) as week,
               count(*) as attempts, round(sum(listened_sec) / 60.0) as minutes, round(avg(percent)) as avg
        from public.listening_attempts where user_id = auth.uid() and submitted_at > now() - interval '8 weeks'
        group by 1) w), '[]'::jsonb),
    'levels', coalesce((select jsonb_agg(v) from (
        select l.level, count(*) as n, round(avg(b.best)) as avg from (
          select lesson_id, max(percent) as best from public.listening_attempts where user_id = auth.uid() group by lesson_id) b
        join public.listening_lessons l on l.id = b.lesson_id group by l.level) v), '[]'::jsonb)
  )
$$;

-- Staff: saving lessons ----------------------------------------------------------------------
-- p is the whole lesson: fields, "categories":[slug], "questions":[{id?,type,prompt,data,points,section,answer,explanation,case_sensitive}],
-- "vocab":[{word,pos,definition,uzbek,example,ipa,collocations,cefr,approved}].
create or replace function public.listening_save_lesson(p jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_id bigint := nullif(p ->> 'id', '')::bigint;
  v_owner uuid;
  q jsonb; v jsonb; v_qid bigint; v_keep bigint[] := '{}'; i int := 0;
begin
  if not public.listening_is_staff(uid) then raise exception 'Teachers only.'; end if;
  if v_id is not null then
    select created_by into v_owner from public.listening_lessons where id = v_id;
    if not found then raise exception 'Lesson not found.'; end if;
    if v_owner is distinct from uid and not public.listening_is_admin(uid) then raise exception 'You can only edit your own lessons.'; end if;
    update public.listening_lessons set
      slug = p ->> 'slug', title = p ->> 'title', summary = coalesce(p ->> 'summary', ''),
      level = p ->> 'level', duration_band = p ->> 'duration_band', duration_sec = coalesce((p ->> 'duration_sec')::int, 0),
      content_type = p ->> 'content_type', accent = coalesce(p ->> 'accent', 'british'),
      speakers = coalesce(p -> 'speakers', '[]'), exam = nullif(p ->> 'exam', ''),
      media = coalesce(p -> 'media', '{}'), cues = coalesce(p -> 'cues', '[]'),
      sections = coalesce(p -> 'sections', '[]'), pre_listening = coalesce(p -> 'pre_listening', '{}'),
      post_listening = coalesce(p -> 'post_listening', '{}'), settings = coalesce(p -> 'settings', '{}'),
      difficulty = coalesce((p ->> 'difficulty')::int, 3), featured = coalesce((p ->> 'featured')::boolean, false)
    where id = v_id;
  else
    insert into public.listening_lessons (slug, title, summary, level, duration_band, duration_sec, content_type, accent,
      speakers, exam, media, cues, sections, pre_listening, post_listening, settings, difficulty, featured,
      ai_generated, created_by, status)
    values (p ->> 'slug', p ->> 'title', coalesce(p ->> 'summary', ''), p ->> 'level', p ->> 'duration_band',
      coalesce((p ->> 'duration_sec')::int, 0), p ->> 'content_type', coalesce(p ->> 'accent', 'british'),
      coalesce(p -> 'speakers', '[]'), nullif(p ->> 'exam', ''), coalesce(p -> 'media', '{}'),
      coalesce(p -> 'cues', '[]'), coalesce(p -> 'sections', '[]'), coalesce(p -> 'pre_listening', '{}'),
      coalesce(p -> 'post_listening', '{}'), coalesce(p -> 'settings', '{}'), coalesce((p ->> 'difficulty')::int, 3),
      coalesce((p ->> 'featured')::boolean, false), coalesce((p ->> 'ai_generated')::boolean, false), uid, 'draft')
    returning id into v_id;
  end if;

  if p ? 'transcript' then
    insert into public.listening_transcripts (lesson_id, segments) values (v_id, coalesce(p -> 'transcript', '[]'))
    on conflict (lesson_id) do update set segments = excluded.segments;
  end if;

  if p ? 'categories' then
    delete from public.listening_lesson_categories where lesson_id = v_id;
    insert into public.listening_lesson_categories (lesson_id, category)
    select v_id, c from jsonb_array_elements_text(p -> 'categories') c
    where exists (select 1 from public.listening_categories k where k.slug = c)
    on conflict do nothing;
  end if;

  if p ? 'questions' then
    for q in select * from jsonb_array_elements(p -> 'questions') loop
      i := i + 1;
      v_qid := nullif(q ->> 'id', '')::bigint;
      if v_qid is not null and exists (select 1 from public.listening_questions where id = v_qid and lesson_id = v_id) then
        update public.listening_questions set position = i, section = nullif(q ->> 'section', '')::int, type = q ->> 'type',
          prompt = q ->> 'prompt', data = coalesce(q -> 'data', '{}'), points = coalesce((q ->> 'points')::numeric, 1)
        where id = v_qid;
      else
        insert into public.listening_questions (lesson_id, position, section, type, prompt, data, points)
        values (v_id, i, nullif(q ->> 'section', '')::int, q ->> 'type', q ->> 'prompt', coalesce(q -> 'data', '{}'),
                coalesce((q ->> 'points')::numeric, 1))
        returning id into v_qid;
      end if;
      insert into public.listening_answer_keys (question_id, answer, explanation, case_sensitive)
      values (v_qid, coalesce(q -> 'answer', '{}'), coalesce(q ->> 'explanation', ''), coalesce((q ->> 'case_sensitive')::boolean, false))
      on conflict (question_id) do update set answer = excluded.answer, explanation = excluded.explanation,
        case_sensitive = excluded.case_sensitive;
      v_keep := v_keep || v_qid;
    end loop;
    delete from public.listening_questions where lesson_id = v_id and not (id = any (v_keep));
  end if;

  if p ? 'vocab' then
    delete from public.listening_vocab lv where lv.lesson_id = v_id
      and not exists (select 1 from public.listening_saved_words s where s.vocab_id = lv.id);
    i := 0;
    for v in select * from jsonb_array_elements(p -> 'vocab') loop
      i := i + 1;
      update public.listening_vocab set position = i, pos = coalesce(v ->> 'pos', ''), definition = coalesce(v ->> 'definition', ''),
        uzbek = coalesce(v ->> 'uzbek', ''), example = coalesce(v ->> 'example', ''), ipa = coalesce(v ->> 'ipa', ''),
        collocations = coalesce((select array_agg(x) from jsonb_array_elements_text(v -> 'collocations') x), '{}'),
        cefr = nullif(v ->> 'cefr', ''), approved = coalesce((v ->> 'approved')::boolean, false)
      where lesson_id = v_id and lower(word) = lower(v ->> 'word');
      if not found then
        insert into public.listening_vocab (lesson_id, position, word, pos, definition, uzbek, example, ipa, collocations, cefr, approved)
        values (v_id, i, v ->> 'word', coalesce(v ->> 'pos', ''), coalesce(v ->> 'definition', ''), coalesce(v ->> 'uzbek', ''),
          coalesce(v ->> 'example', ''), coalesce(v ->> 'ipa', ''),
          coalesce((select array_agg(x) from jsonb_array_elements_text(v -> 'collocations') x), '{}'),
          nullif(v ->> 'cefr', ''), coalesce((v ->> 'approved')::boolean, false));
      end if;
    end loop;
    delete from public.listening_vocab where lesson_id = v_id
      and lower(word) not in (select lower(x ->> 'word') from jsonb_array_elements(p -> 'vocab') x);
  end if;
  return v_id;
end $$;

-- The ten quality questions that must all be ticked before publishing.
create or replace function public.listening_qa_ok(p_qa jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(coalesce((p_qa ->> k)::boolean, false)), false)
  from unnest(array['level','duration','audio','transcript','relevance','distractors','key','explanations','vocabulary','rights']) k
$$;

create or replace function public.listening_set_qa(p_lesson bigint, p_qa jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.listening_is_staff() then raise exception 'Teachers only.'; end if;
  update public.listening_lessons set qa = coalesce(p_qa, '{}') where id = p_lesson
    and (created_by = auth.uid() or public.listening_is_admin());
  if not found then raise exception 'You can only check your own lessons.'; end if;
end $$;

create or replace function public.listening_set_status(p_lesson bigint, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.listening_lessons;
begin
  if not public.listening_is_staff() then raise exception 'Teachers only.'; end if;
  select * into l from public.listening_lessons where id = p_lesson;
  if not found then raise exception 'Lesson not found.'; end if;
  if l.created_by is distinct from auth.uid() and not public.listening_is_admin() then raise exception 'You can only change your own lessons.'; end if;
  if p_status not in ('draft','review','published','archived') then raise exception 'Unknown status.'; end if;
  if p_status = 'published' then
    if not public.listening_qa_ok(l.qa) then raise exception 'Tick all ten quality checks first.'; end if;
    if coalesce(l.media ->> 'url', '') = '' then raise exception 'Add audio or video first.'; end if;
    if not exists (select 1 from public.listening_questions q join public.listening_answer_keys k on k.question_id = q.id
                   where q.lesson_id = p_lesson) then raise exception 'Add at least one question with an answer.'; end if;
  end if;
  update public.listening_lessons set status = p_status,
    reviewed_by = case when p_status = 'published' then auth.uid() else reviewed_by end,
    published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end
  where id = p_lesson;
end $$;

create or replace function public.listening_duplicate_lesson(p_lesson bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_new bigint; q record; v_q bigint; n int := 1;
begin
  if not public.listening_is_staff() then raise exception 'Teachers only.'; end if;
  if not exists (select 1 from public.listening_lessons where id = p_lesson) then raise exception 'Lesson not found.'; end if;
  while exists (select 1 from public.listening_lessons where slug = (select left(slug, 70) from public.listening_lessons where id = p_lesson) || '-copy-' || n) loop
    n := n + 1;
  end loop;
  insert into public.listening_lessons (slug, title, summary, level, duration_band, duration_sec, content_type, accent, speakers,
    exam, media, cues, sections, pre_listening, post_listening, settings, difficulty, ai_generated, created_by, status)
  select left(slug, 70) || '-copy-' || n, left(title || ' (copy)', 160), summary, level, duration_band, duration_sec, content_type,
    accent, speakers, exam, media, cues, sections, pre_listening, post_listening, settings, difficulty, ai_generated, auth.uid(), 'draft'
  from public.listening_lessons where id = p_lesson returning id into v_new;
  insert into public.listening_transcripts (lesson_id, segments)
    select v_new, segments from public.listening_transcripts where lesson_id = p_lesson;
  insert into public.listening_lesson_categories (lesson_id, category)
    select v_new, category from public.listening_lesson_categories where lesson_id = p_lesson;
  for q in select * from public.listening_questions where lesson_id = p_lesson order by position, id loop
    insert into public.listening_questions (lesson_id, position, section, type, prompt, data, points)
    values (v_new, q.position, q.section, q.type, q.prompt, q.data, q.points) returning id into v_q;
    insert into public.listening_answer_keys (question_id, answer, explanation, case_sensitive)
      select v_q, answer, explanation, case_sensitive from public.listening_answer_keys where question_id = q.id;
  end loop;
  insert into public.listening_vocab (lesson_id, position, word, pos, definition, uzbek, example, ipa, collocations, cefr, approved)
    select v_new, position, word, pos, definition, uzbek, example, ipa, collocations, cefr, approved
    from public.listening_vocab where lesson_id = p_lesson;
  return v_new;
end $$;

-- Staff: classes, assignments, feedback -------------------------------------------------------
create or replace function public.listening_create_class(p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code text; v_id bigint;
begin
  if not public.listening_is_staff() then raise exception 'Teachers only.'; end if;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when v_code ~ '^[A-Z0-9]{6}$' and not exists (select 1 from public.listening_classes where join_code = v_code);
  end loop;
  insert into public.listening_classes (name, teacher_id, join_code) values (btrim(p_name), auth.uid(), v_code) returning id into v_id;
  return jsonb_build_object('id', v_id, 'join_code', v_code);
end $$;

create or replace function public.listening_join_class(p_code text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  if not public.listening_can_write() then raise exception 'Your account cannot join classes right now.'; end if;
  select id into v_id from public.listening_classes where join_code = upper(btrim(p_code));
  if not found then raise exception 'No class has this code.'; end if;
  insert into public.listening_class_members (class_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_id;
end $$;

create or replace function public.listening_leave_class(p_class bigint, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = auth.uid() then
    delete from public.listening_class_members where class_id = p_class and user_id = auth.uid();
  elsif exists (select 1 from public.listening_classes where id = p_class and (teacher_id = auth.uid() or public.listening_is_admin())) then
    delete from public.listening_class_members where class_id = p_class and user_id = p_user;
  else
    raise exception 'Not allowed.';
  end if;
end $$;

create or replace function public.listening_assign(p_class bigint, p_lesson bigint, p_mode text, p_due timestamptz, p_note text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_title text;
begin
  if not exists (select 1 from public.listening_classes where id = p_class and (teacher_id = auth.uid() or public.listening_is_admin())) then
    raise exception 'You can only assign to your own classes.';
  end if;
  select title into v_title from public.listening_lessons where id = p_lesson and status = 'published';
  if not found then raise exception 'Only published lessons can be assigned.'; end if;
  insert into public.listening_assignments (class_id, lesson_id, mode, due_at, note, created_by)
  values (p_class, p_lesson, coalesce(p_mode, 'practice'), p_due, coalesce(left(p_note, 500), ''), auth.uid())
  returning id into v_id;
  insert into public.listening_notifications (user_id, kind, body, link)
  select m.user_id, 'assignment', left('New assignment: ' || v_title, 300), '/listening/assignments'
  from public.listening_class_members m where m.class_id = p_class;
  return v_id;
end $$;

create or replace function public.listening_delete_assignment(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.listening_assignments s where s.id = p_id and exists (
    select 1 from public.listening_classes c where c.id = s.class_id and (c.teacher_id = auth.uid() or public.listening_is_admin()));
  if not found then raise exception 'Not allowed.'; end if;
end $$;

create or replace function public.listening_give_feedback(p_attempt bigint, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select user_id into v_user from public.listening_attempts where id = p_attempt;
  if not found or not public.listening_teaches(v_user) then raise exception 'You can only give feedback to your students.'; end if;
  insert into public.listening_feedback (attempt_id, teacher_id, body) values (p_attempt, auth.uid(), btrim(p_body));
  insert into public.listening_notifications (user_id, kind, body, link)
  values (v_user, 'feedback', 'Your teacher left feedback on a listening attempt.', '/listening/attempt/' || p_attempt);
end $$;

-- Execute rights: Supabase lets signed-in users call public functions; every function
-- above checks the caller itself, and the internal ones need the listening.internal flag.
