-- =====================================================================
-- Writing Academy (IELTS Academic + Uzbekistan CEFR Multilevel)
-- Supabase / PostgreSQL schema  —  Phase 1 design, version 0.1 (2026-12-21)
--
-- Conventions
--   * auth.users is the "Users" entity (managed by Supabase Auth).
--   * Every learner-owned row carries user_id -> auth.users(id) ON DELETE CASCADE,
--     so deleting the auth user deletes all of that learner's data.
--   * RLS is enabled on every table in schema public.
--   * Assessment output (scores, corrections) is written ONLY by the server
--     (service_role key in Next.js route handlers); learners can read it but
--     never insert or change it.
--   * Answer keys live in exercise_item_keys, which no client role can read.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. Enumerations
-- ---------------------------------------------------------------------
create type exam_system       as enum ('ielts_academic', 'multilevel');
create type task_code         as enum ('ielts_t1', 'ielts_t2', 'ml_1_1', 'ml_1_2', 'ml_2');
create type cefr_level        as enum ('below_a1', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2');
create type user_role         as enum ('student', 'teacher', 'admin');
create type ui_language       as enum ('uz', 'en');
create type assessment_mode   as enum ('examiner', 'instructor');
create type content_status    as enum ('draft', 'in_review', 'published', 'archived');
create type difficulty_tier   as enum ('foundation', 'intermediate', 'upper_intermediate', 'advanced');
create type submission_status as enum ('draft', 'submitted', 'assessing', 'assessed', 'failed');
create type assessment_status as enum ('queued', 'running', 'completed', 'failed', 'rejected');
create type score_scale       as enum ('ielts_band_0_9', 'ml_task_0_5', 'ml_task_0_6');
create type requirement_state as enum ('fully', 'partially', 'not_addressed');
create type correction_kind   as enum ('error', 'unnatural', 'style', 'advanced_alternative');
create type error_category    as enum (
  'grammar', 'article', 'tense', 'subject_verb_agreement', 'word_choice', 'collocation',
  'preposition', 'punctuation', 'spelling', 'fragment', 'run_on', 'awkward_expression',
  'register', 'word_order', 'word_form', 'cohesion', 'other');
create type exercise_type     as enum (
  'multiple_choice', 'drag_drop', 'sentence_correction', 'gap_fill', 'word_formation',
  'paraphrasing', 'sentence_transformation', 'paragraph_ordering', 'error_identification',
  'vocabulary_matching', 'short_writing', 'timed_writing');
create type daily_task_status as enum ('pending', 'in_progress', 'done', 'skipped');
create type daily_activity    as enum ('vocabulary', 'grammar', 'technique_lesson', 'short_writing',
                                       'assessment_review', 'revision', 'full_task');
create type goal_period       as enum ('weekly', 'monthly', 'target');
create type vocab_status      as enum ('new', 'learning', 'known');

-- ---------------------------------------------------------------------
-- 1. Generic helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. Users & profiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  full_name          text not null check (char_length(full_name) between 1 and 120),
  role               user_role not null default 'student',
  target_exam        exam_system,
  current_cefr       cefr_level,
  target_cefr        cefr_level,
  target_ielts_band  numeric(2,1) check (target_ielts_band between 0 and 9 and (target_ielts_band * 2) = trunc(target_ielts_band * 2)),
  interface_language ui_language not null default 'uz',
  timezone           text not null default 'Asia/Tashkent',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.user_preferences (
  user_id                 uuid primary key references auth.users(id) on delete cascade,
  instruction_language    text not null default 'both' check (instruction_language in ('uz', 'en', 'both')),
  default_mode            assessment_mode not null default 'instructor',
  daily_minutes           int not null default 60 check (daily_minutes between 10 and 240),
  reminders_enabled       boolean not null default true,
  reminder_local_time     time not null default '19:00',
  show_uz_explanations    boolean not null default true,
  show_improved_version   boolean not null default true,
  share_with_teacher      boolean not null default false,
  updated_at              timestamptz not null default now()
);
create trigger trg_prefs_updated before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- Role helpers (SECURITY DEFINER so policies on profiles do not recurse)
create or replace function public.current_role_of(uid uuid) returns user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = uid
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('teacher', 'admin') from public.profiles where id = auth.uid()), false)
$$;

-- New auth user -> profile, preferences, streak row.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, target_exam, current_cefr, target_cefr, target_ielts_band, interface_language)
  values (
    new.id,
    coalesce(nullif(meta->>'full_name', ''), split_part(coalesce(new.email, 'user'), '@', 1)),
    nullif(meta->>'target_exam', '')::exam_system,
    nullif(meta->>'current_cefr', '')::cefr_level,
    nullif(meta->>'target_cefr', '')::cefr_level,
    nullif(meta->>'target_ielts_band', '')::numeric,
    coalesce(nullif(meta->>'interface_language', ''), 'uz')::ui_language
  );
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.daily_streaks (user_id) values (new.id);
  return new;
end $$;

-- Learners may edit their profile but never their own role.
create or replace function public.guard_profile_role() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  -- only client roles are restricted; service_role / dashboard (postgres) may change roles
  if new.role is distinct from old.role
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'role can only be changed by an administrator';
  end if;
  return new;
end $$;
create trigger trg_profiles_role_guard before update on public.profiles
  for each row execute function public.guard_profile_role();

create table public.learning_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  period        goal_period not null,
  metric        text not null check (metric in ('submissions', 'minutes', 'lessons', 'exercises',
                                                 'ielts_band', 'ml_task_score', 'cefr_level')),
  task          task_code,
  target_value  numeric not null,
  period_start  date,
  period_end    date,
  achieved_at   timestamptz,
  created_at    timestamptz not null default now(),
  check (period_end is null or period_start is null or period_end >= period_start)
);
create index on public.learning_goals (user_id, period);

-- ---------------------------------------------------------------------
-- 3. Versioned official specifications (CMS-managed, admin-only writes)
-- ---------------------------------------------------------------------
create table public.exam_specs (
  id                       uuid primary key default gen_random_uuid(),
  exam                     exam_system not null,
  task                     task_code not null,
  version                  text not null,               -- e.g. 'uzbmb-2025-10' or 'ielts-wbd-2023-05'
  effective_from           date,
  is_current               boolean not null default false,
  title_en                 text not null,
  title_uz                 text not null,
  target_level             cefr_level,
  word_min                 int,                          -- IELTS: minimum; ML: lower bound of range
  word_max                 int,                          -- ML upper bound (null for IELTS)
  word_target_note         text,                         -- 'approximately 50', 'at least 150', ...
  recommended_minutes      int,
  section_minutes          int,                          -- whole writing paper
  score_scale              score_scale not null,
  score_min                numeric not null,
  score_max                numeric not null,
  scoring_model            text not null check (scoring_model in ('analytic_4_criteria', 'holistic_task_specific')),
  criteria                 jsonb not null,               -- criterion codes + names uz/en (+ weights)
  descriptors              jsonb not null,               -- band/score descriptors as published
  deterministic_rules      jsonb not null default '[]',  -- word-count / blank / L1 rules (official or platform)
  source_urls              text[] not null,
  source_published         date,
  verified_at              date not null,
  verification_note        text,
  status                   content_status not null default 'published',
  created_at               timestamptz not null default now(),
  unique (task, version)
);
create unique index exam_specs_one_current_per_task on public.exam_specs (task) where is_current;

-- Raw-to-scale conversion (Multilevel writing section: raw 0–16 -> 0–75)
create table public.score_conversions (
  id            uuid primary key default gen_random_uuid(),
  exam          exam_system not null,
  section       text not null default 'writing',
  version       text not null,
  raw_score     numeric(4,1) not null,
  scaled_score  int not null check (scaled_score between 0 and 75),
  band_label    text,                       -- 'C1', 'B2', 'B1', 'below_B1' (official overall bands)
  source_url    text not null,
  verified_at   date not null,
  unique (exam, section, version, raw_score)
);

-- ---------------------------------------------------------------------
-- 4. Learning content (CMS)
-- ---------------------------------------------------------------------
create table public.grammar_topics (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title_en      text not null,
  title_uz      text not null,
  tags          text[] not null default '{}',     -- links error_category -> topic for remediation
  error_categories error_category[] not null default '{}',
  min_level     cefr_level,
  body          jsonb not null default '{}',      -- explanation uz/en, examples
  status        content_status not null default 'draft',
  updated_at    timestamptz not null default now()
);
create trigger trg_grammar_updated before update on public.grammar_topics
  for each row execute function public.set_updated_at();

create table public.lessons (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  exam              exam_system not null,
  task              task_code not null,
  unit_code         text not null,                     -- e.g. 'IT1-LINE-03', 'ML12-COMPLAINT-02'
  sort_order        int not null default 0,
  title_en          text not null,
  title_uz          text not null,
  question_type     text,                              -- 'line_graph', 'opinion', 'complaint', 'blog_post' ...
  tier              difficulty_tier not null,
  cefr_target       cefr_level,
  objectives        jsonb not null default '[]',       -- [{en, uz}]
  body              jsonb not null,                    -- ordered blocks: explanation/example/tip/checklist (uz+en)
  estimated_minutes int not null default 10,
  spec_version      text,                              -- which exam_specs version it was written against
  sources           jsonb not null default '[]',       -- [{title, url}]
  last_verified_at  date,
  status            content_status not null default 'draft',
  version           int not null default 1,
  updated_by        uuid references auth.users(id) on delete set null,
  updated_at        timestamptz not null default now(),
  created_at        timestamptz not null default now()
);
create index on public.lessons (exam, task, status, sort_order);
create trigger trg_lessons_updated before update on public.lessons
  for each row execute function public.set_updated_at();

create table public.vocab_entries (
  id             uuid primary key default gen_random_uuid(),
  headword       text not null,
  part_of_speech text,
  topic          text not null,                        -- 'education', 'technology', ..., 'trends', 'formal_email'
  task           task_code,
  cefr           cefr_level,
  meaning_en     text not null,
  meaning_uz     text not null,
  example_en     text not null,
  collocations   text[] not null default '{}',
  synonyms       text[] not null default '{}',
  incorrect_usage jsonb not null default '[]',         -- [{wrong, why_uz}]
  register       text check (register in ('formal', 'neutral', 'informal')),
  status         content_status not null default 'draft',
  updated_at     timestamptz not null default now(),
  unique (headword, part_of_speech, topic)
);
create trigger trg_vocab_updated before update on public.vocab_entries
  for each row execute function public.set_updated_at();

create table public.exercises (
  id                  uuid primary key default gen_random_uuid(),
  lesson_id           uuid references public.lessons(id) on delete set null,
  exam                exam_system,
  task                task_code,
  type                exercise_type not null,
  tier                difficulty_tier not null,
  cefr_target         cefr_level,
  skill_tags          text[] not null default '{}',    -- 'articles', 'overview', 'formal_register', ...
  error_categories    error_category[] not null default '{}',
  title_en            text not null,
  title_uz            text not null,
  instructions_en     text not null,
  instructions_uz     text not null,
  learning_objective_en text not null,
  learning_objective_uz text not null,
  time_limit_seconds  int,
  status              content_status not null default 'draft',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.exercises (task, tier, status);
create index on public.exercises using gin (skill_tags);
create index on public.exercises using gin (error_categories);
create trigger trg_exercises_updated before update on public.exercises
  for each row execute function public.set_updated_at();

-- Public part of an item (what the learner sees)
create table public.exercise_items (
  id           uuid primary key default gen_random_uuid(),
  exercise_id  uuid not null references public.exercises(id) on delete cascade,
  position     int not null,
  prompt       jsonb not null,          -- stem, options, tokens to order, gap markers ...
  max_points   numeric not null default 1,
  unique (exercise_id, position)
);

-- Private part: answers + explanations. No client policy => unreadable by anon/authenticated.
create table public.exercise_item_keys (
  item_id          uuid primary key references public.exercise_items(id) on delete cascade,
  answer           jsonb not null,      -- accepted answers / ordering / regex list
  explanation_en   text not null,
  explanation_uz   text not null,
  grading          text not null default 'exact' check (grading in ('exact', 'any_of', 'ordered', 'ai_rubric'))
);

-- Writing questions (exam prompts)
create table public.questions (
  id                 uuid primary key default gen_random_uuid(),
  exam               exam_system not null,
  task               task_code not null,
  spec_version       text not null,
  question_type      text not null,                   -- 'bar_chart', 'discussion', 'complaint', 'forum_post' ...
  topic              text not null,
  cefr_target        cefr_level,
  tier               difficulty_tier,
  -- Multilevel 1.1/1.2 share one situation: same set_code, two rows.
  set_code           text,
  instruction_en     text not null,
  instruction_uz     text not null,
  input_text         text,                             -- incoming email / notice (ML), prompt statement (ML 2)
  required_points    jsonb not null default '[]',      -- [{id, en, uz}] checked in task-fulfilment table
  visual             jsonb,                            -- IELTS T1: {chart_type, dataset, units, source_note, spec}
  visual_alt_text_en text,
  time_limit_minutes int,
  originality_note   text not null default 'original',  -- never copied from copyrighted banks
  status             content_status not null default 'draft',
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (task <> 'ielts_t1' or visual is not null)
);
create index on public.questions (task, status);
create index on public.questions (set_code);
create trigger trg_questions_updated before update on public.questions
  for each row execute function public.set_updated_at();

create table public.model_answers (
  id               uuid primary key default gen_random_uuid(),
  question_id      uuid not null references public.questions(id) on delete cascade,
  label            text not null,                      -- 'Band 6.5 sample', 'Task 1.2 – strong'
  estimated_score  numeric,
  score_scale      score_scale not null,
  text             text not null,
  annotations      jsonb not null default '[]',        -- thesis, topic sentences, vocab, grammar notes (uz/en)
  weaknesses       jsonb not null default '[]',
  explanation_uz   text not null,
  explanation_en   text not null,
  disclaimer_shown boolean not null default true,      -- "indicative, not a guarantee"
  status           content_status not null default 'draft',
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5. Learner progress on content
-- ---------------------------------------------------------------------
create table public.lesson_progress (
  user_id      uuid not null references auth.users(id) on delete cascade,
  lesson_id    uuid not null references public.lessons(id) on delete cascade,
  started_at   timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, lesson_id)
);

create table public.exercise_attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  exercise_id   uuid not null references public.exercises(id) on delete cascade,
  item_id       uuid references public.exercise_items(id) on delete cascade,
  answer        jsonb,
  revealed      boolean not null default false,        -- learner asked to see the key first
  points        numeric,
  max_points    numeric,
  is_correct    boolean,
  feedback      jsonb,                                 -- written by server (key explanation / AI feedback)
  time_spent_seconds int,
  daily_task_id uuid,
  created_at    timestamptz not null default now()
);
create index on public.exercise_attempts (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6. Writing submissions
-- ---------------------------------------------------------------------
create table public.exam_sessions (            -- full simulations: ML 60-min (1.1+1.2+2) or IELTS T1+T2
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  exam                exam_system not null,
  spec_version        text not null,
  mode                assessment_mode not null default 'examiner',
  started_at          timestamptz not null default now(),
  deadline_at         timestamptz,
  finished_at         timestamptz,
  -- results (server-written)
  ml_raw_total        numeric(4,1) check (ml_raw_total between 0 and 16),
  ml_scaled_75        int check (ml_scaled_75 between 0 and 75),
  ml_band_label       text,
  ielts_writing_band  numeric(2,1) check (ielts_writing_band between 0 and 9),
  result_note         text
);
create index on public.exam_sessions (user_id, started_at desc);

create table public.writing_submissions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  question_id         uuid references public.questions(id) on delete set null,
  exam_session_id     uuid references public.exam_sessions(id) on delete cascade,
  previous_attempt_id uuid references public.writing_submissions(id) on delete set null,
  attempt_no          int not null default 1,
  exam                exam_system not null,
  task                task_code not null,
  mode                assessment_mode not null,
  status              submission_status not null default 'draft',
  -- snapshot of the question as shown (questions can be edited later)
  question_snapshot   jsonb not null default '{}',
  text                text not null default '',
  word_count          int not null default 0,
  char_count          int not null default 0,
  time_spent_seconds  int not null default 0 check (time_spent_seconds >= 0),
  started_at          timestamptz not null default now(),
  submitted_at        timestamptz,
  updated_at          timestamptz not null default now(),
  check (char_length(text) <= 20000),
  check ((exam = 'ielts_academic' and task in ('ielts_t1', 'ielts_t2'))
      or (exam = 'multilevel'     and task in ('ml_1_1', 'ml_1_2', 'ml_2')))
);
create index on public.writing_submissions (user_id, submitted_at desc);
create index on public.writing_submissions (user_id, task, status);
create trigger trg_submissions_updated before update on public.writing_submissions
  for each row execute function public.set_updated_at();

-- Once submitted, the learner's text is frozen; only the server moves status forward.
create or replace function public.guard_submission() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') then   -- server (service_role) or dashboard
    return new;
  end if;
  if old.status <> 'draft' then
    raise exception 'a submitted response cannot be edited; start a new attempt instead';
  end if;
  if new.status not in ('draft', 'submitted') then
    raise exception 'only the server can set status %', new.status;
  end if;
  if new.user_id <> old.user_id or new.exam <> old.exam or new.task <> old.task then
    raise exception 'ownership and task cannot change';
  end if;
  if new.status = 'submitted' then
    new.submitted_at := now();
  end if;
  return new;
end $$;
create trigger trg_submissions_guard before update on public.writing_submissions
  for each row execute function public.guard_submission();

-- Auto-save history (one row per saved draft; latest text also lives on the submission)
create table public.submission_drafts (
  id             uuid primary key default gen_random_uuid(),
  submission_id  uuid not null references public.writing_submissions(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  text           text not null check (char_length(text) <= 20000),
  word_count     int not null,
  saved_at       timestamptz not null default now()
);
create index on public.submission_drafts (submission_id, saved_at desc);

-- ---------------------------------------------------------------------
-- 7. Assessment output (server-written)
-- ---------------------------------------------------------------------
create table public.assessment_results (
  id                  uuid primary key default gen_random_uuid(),
  submission_id       uuid not null references public.writing_submissions(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  engine              task_code not null,                -- one engine per task type
  spec_version        text not null,
  engine_version      text not null,                     -- prompt + schema version, e.g. 'ml_1_2@0.3.0'
  model_id            text not null,
  status              assessment_status not null default 'queued',
  score_scale         score_scale not null,
  overall_score       numeric(3,1),                       -- IELTS task band or ML task score
  rater_scores        numeric[] not null default '{}',   -- independent scoring passes
  rater_agreement     text check (rater_agreement in ('agree', 'adjacent', 'disagree')),
  cefr_estimate       cefr_level,
  confidence          text check (confidence in ('high', 'medium', 'low')),
  limitations_uz      text,
  limitations_en      text,
  word_count          int,
  word_count_flag     text,                               -- 'under', 'in_range', 'over'
  summary_uz          text,
  summary_en          text,
  strengths           jsonb not null default '[]',
  weaknesses          jsonb not null default '[]',
  priorities          jsonb not null default '[]',
  coherence_analysis  jsonb not null default '{}',
  content_structure   jsonb not null default '{}',
  improved_version    text,                               -- labelled learning example
  next_exercises      jsonb not null default '[]',        -- exercise ids / tags generated for "Practise my weaknesses"
  raw_output          jsonb,                              -- validated JSON as returned
  error_message       text,
  is_current          boolean not null default true,
  input_tokens        int,
  output_tokens       int,
  created_at          timestamptz not null default now(),
  completed_at        timestamptz,
  check ((score_scale = 'ielts_band_0_9' and (overall_score is null or (overall_score between 0 and 9 and overall_score * 2 = trunc(overall_score * 2))))
      or (score_scale = 'ml_task_0_5'    and (overall_score is null or overall_score between 0 and 5))
      or (score_scale = 'ml_task_0_6'    and (overall_score is null or overall_score between 0 and 6)))
);
create unique index assessment_one_current on public.assessment_results (submission_id) where is_current;
create index on public.assessment_results (user_id, created_at desc);
create index on public.assessment_results (user_id, engine, created_at);

create table public.criterion_scores (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.assessment_results(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  engine          task_code not null,
  criterion       text not null check (criterion in (
                    'TA', 'TR', 'CC', 'LR', 'GRA',                         -- IELTS (scored)
                    'ML_HOLISTIC',                                          -- ML (scored)
                    'ML_TASK', 'ML_REGISTER', 'ML_GRAMMAR', 'ML_PUNCT_SPELL',
                    'ML_VOCAB', 'ML_COHESION')),                            -- ML aspects (analysed, not scored)
  is_scored       boolean not null,
  score           numeric(3,1),
  max_score       numeric(3,1),
  level_descriptor text,                  -- which published band/descriptor matched
  justification_en text not null,
  justification_uz text not null,
  evidence        jsonb not null default '[]',   -- quotes from the learner text
  check ((is_scored and score is not null and max_score is not null and score between 0 and max_score)
      or (not is_scored and score is null)),
  unique (assessment_id, criterion)
);
create index on public.criterion_scores (user_id, engine, criterion);

create table public.requirement_checks (
  id             uuid primary key default gen_random_uuid(),
  assessment_id  uuid not null references public.assessment_results(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  requirement_id text not null,           -- matches questions.required_points[].id or 'overview', 'position'
  label_en       text not null,
  label_uz       text not null,
  state          requirement_state not null,
  comment_uz     text not null,
  comment_en     text
);

create table public.sentence_corrections (
  id               uuid primary key default gen_random_uuid(),
  assessment_id    uuid not null references public.assessment_results(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  sentence_index   int not null,
  start_char       int,
  end_char         int,
  original         text not null,
  corrected        text not null,
  kind             correction_kind not null,        -- error vs unnatural vs style vs advanced alternative
  category         error_category not null,
  problem_en       text not null,
  explanation_uz   text not null,
  rule_ref         uuid references public.grammar_topics(id) on delete set null,
  check (start_char is null or end_char is null or end_char >= start_char)
);
create index on public.sentence_corrections (assessment_id, sentence_index);
create index on public.sentence_corrections (user_id, category);

-- ---------------------------------------------------------------------
-- 8. Learner vocabulary & grammar weakness tracking
-- ---------------------------------------------------------------------
create table public.vocabulary_records (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  vocab_entry_id     uuid references public.vocab_entries(id) on delete set null,
  source_assessment  uuid references public.assessment_results(id) on delete set null,
  original_expression text,
  better_expression  text not null,
  meaning_uz         text not null,
  explanation_uz     text,
  example_en         text,
  collocation        text,
  register           text check (register in ('formal', 'neutral', 'informal')),
  status             vocab_status not null default 'new',
  review_due_on      date not null default current_date,
  review_interval_days int not null default 1,
  times_reviewed     int not null default 0,
  created_at         timestamptz not null default now()
);
create index on public.vocabulary_records (user_id, review_due_on);

create table public.grammar_weaknesses (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  category         error_category not null,
  grammar_topic_id uuid references public.grammar_topics(id) on delete set null,
  occurrences      int not null default 0,
  submissions_seen int not null default 0,
  last_seen_at     timestamptz,
  resolved_at      timestamptz,
  unique (user_id, category)
);

-- Rolls sentence_corrections of kind 'error' into grammar_weaknesses.
create or replace function public.roll_up_weakness() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'error' then
    insert into public.grammar_weaknesses (user_id, category, occurrences, submissions_seen, last_seen_at)
    values (new.user_id, new.category, 1, 1, now())
    on conflict (user_id, category) do update
      set occurrences  = public.grammar_weaknesses.occurrences + 1,
          last_seen_at = now(),
          resolved_at  = null;
  end if;
  return new;
end $$;
create trigger trg_corrections_rollup after insert on public.sentence_corrections
  for each row execute function public.roll_up_weakness();

-- ---------------------------------------------------------------------
-- 9. Daily learning, history, streaks, progress, achievements
-- ---------------------------------------------------------------------
create table public.daily_tasks (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  plan_date       date not null,
  position        int not null,
  activity        daily_activity not null,
  minutes         int not null check (minutes between 1 and 120),
  lesson_id       uuid references public.lessons(id) on delete set null,
  exercise_id     uuid references public.exercises(id) on delete set null,
  question_id     uuid references public.questions(id) on delete set null,
  reason_tag      text,                         -- e.g. 'weakness:article', 'goal:ielts_t2'
  reason_uz       text,
  status          daily_task_status not null default 'pending',
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  unique (user_id, plan_date, position)
);
create index on public.daily_tasks (user_id, plan_date);

create table public.learning_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  event_type  text not null check (event_type in (
                'lesson_started', 'lesson_completed', 'exercise_attempted', 'submission_created',
                'submission_submitted', 'assessment_completed', 'daily_task_done', 'vocab_reviewed',
                'goal_achieved', 'achievement_earned', 'tutor_session')),
  ref_table   text,
  ref_id      uuid,
  minutes     numeric(5,1) not null default 0,
  metadata    jsonb not null default '{}',
  occurred_at timestamptz not null default now()
);
create index on public.learning_history (user_id, occurred_at desc);

create table public.daily_streaks (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  current_streak   int not null default 0,
  longest_streak   int not null default 0,
  last_active_date date,
  total_active_days int not null default 0,
  updated_at       timestamptz not null default now()
);

-- Called by the server when a learner completes any learning activity.
-- A missed day simply restarts the count; nothing is taken away (longest_streak stays).
create or replace function public.touch_daily_streak(p_user uuid, p_day date)
returns public.daily_streaks
language plpgsql security definer set search_path = public as $$
declare
  s public.daily_streaks;
begin
  insert into public.daily_streaks (user_id) values (p_user) on conflict do nothing;
  select * into s from public.daily_streaks where user_id = p_user for update;
  if s.last_active_date = p_day then
    return s;
  elsif s.last_active_date = p_day - 1 then
    s.current_streak := s.current_streak + 1;
  else
    s.current_streak := 1;
  end if;
  s.longest_streak    := greatest(s.longest_streak, s.current_streak);
  s.last_active_date  := p_day;
  s.total_active_days := s.total_active_days + 1;
  update public.daily_streaks
     set current_streak = s.current_streak, longest_streak = s.longest_streak,
         last_active_date = s.last_active_date, total_active_days = s.total_active_days,
         updated_at = now()
   where user_id = p_user;
  return s;
end $$;

create table public.weekly_progress (
  user_id            uuid not null references auth.users(id) on delete cascade,
  week_start         date not null,                 -- Monday, learner's time zone
  task               task_code not null,
  criterion          text not null,                 -- 'OVERALL', 'TA', 'TR', 'CC', 'LR', 'GRA', 'ML_HOLISTIC'
  submissions        int not null default 0,
  avg_score          numeric(3,2),
  best_score         numeric(3,1),
  minutes_studied    numeric(6,1) not null default 0,
  trend              text check (trend in ('improving', 'stable', 'declining', 'insufficient_data')),
  computed_at        timestamptz not null default now(),
  primary key (user_id, week_start, task, criterion)
);

create table public.achievements (
  code         text primary key,
  title_en     text not null,
  title_uz     text not null,
  description_en text not null,
  description_uz text not null,
  rule         jsonb not null,           -- evaluated by the server
  icon         text
);

create table public.user_achievements (
  user_id      uuid not null references auth.users(id) on delete cascade,
  code         text not null references public.achievements(code) on delete cascade,
  earned_at    timestamptz not null default now(),
  primary key (user_id, code)
);

-- ---------------------------------------------------------------------
-- 10. Instructor-mode tutor conversations
-- ---------------------------------------------------------------------
create table public.tutor_sessions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  submission_id  uuid references public.writing_submissions(id) on delete set null,
  question_id    uuid references public.questions(id) on delete set null,
  task           task_code not null,
  stage          text not null default 'analyse_question'
                 check (stage in ('analyse_question', 'ideas', 'plan', 'drafting', 'review', 'rewrite', 'done')),
  started_at     timestamptz not null default now(),
  ended_at       timestamptz
);
create table public.tutor_messages (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.tutor_sessions(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        text not null check (role in ('learner', 'tutor')),
  content     text not null check (char_length(content) <= 8000),
  created_at  timestamptz not null default now()
);
create index on public.tutor_messages (session_id, id);

-- ---------------------------------------------------------------------
-- 11. AI usage & quotas (cost control)
-- ---------------------------------------------------------------------
create table public.ai_usage (
  id             bigint generated always as identity primary key,
  user_id        uuid references auth.users(id) on delete set null,
  purpose        text not null check (purpose in ('assessment', 'tutor', 'exercise_feedback', 'daily_plan', 'content_draft')),
  engine         task_code,
  model_id       text not null,
  input_tokens   int not null default 0,
  output_tokens  int not null default 0,
  cache_read_tokens int not null default 0,
  cost_usd       numeric(10,5),
  created_at     timestamptz not null default now()
);
create index on public.ai_usage (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 12. Optional teacher class view (decision pending)
-- ---------------------------------------------------------------------
create table public.classes (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  join_code    text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at   timestamptz not null default now()
);
create table public.class_members (
  class_id     uuid not null references public.classes(id) on delete cascade,
  student_id   uuid not null references auth.users(id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (class_id, student_id)
);

-- Teacher can see a student's writing only if the student joined the class
-- AND switched on sharing in preferences.
create or replace function public.teacher_can_view(student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.class_members m
      join public.classes c on c.id = m.class_id
      join public.user_preferences p on p.user_id = m.student_id
     where m.student_id = student
       and c.teacher_id = auth.uid()
       and p.share_with_teacher
  )
$$;

-- ---------------------------------------------------------------------
-- 13. Scoring helpers
-- ---------------------------------------------------------------------
-- Multilevel writing: raw (0–16, .5 steps) -> 0–75, using the stored official table.
create or replace function public.ml_writing_scaled(p_raw numeric, p_version text default null)
returns table (scaled_score int, band_label text)
language sql stable set search_path = public as $$
  select sc.scaled_score, sc.band_label
    from public.score_conversions sc
   where sc.exam = 'multilevel' and sc.section = 'writing'
     and sc.version = coalesce(p_version, (select max(version) from public.score_conversions where exam = 'multilevel' and section = 'writing'))
     and sc.raw_score = round(p_raw * 2) / 2
$$;

-- IELTS: round to nearest half band, .25 -> up to .5, .75 -> up to next whole band
-- (published rule for the OVERALL band; platform applies it to the Writing estimate too — provisional).
create or replace function public.ielts_round(p numeric) returns numeric
language sql immutable as $$
  select floor(p) + case
           when p - floor(p) <  0.25 then 0
           when p - floor(p) <  0.75 then 0.5
           else 1 end
$$;

-- ---------------------------------------------------------------------
-- 14. Views for charts (security_invoker -> RLS of underlying tables applies)
-- ---------------------------------------------------------------------
create view public.v_criterion_history with (security_invoker = true) as
select a.user_id, a.engine as task, s.submitted_at, a.id as assessment_id,
       c.criterion, c.score, c.max_score, a.score_scale
  from public.assessment_results a
  join public.criterion_scores c on c.assessment_id = a.id
  join public.writing_submissions s on s.id = a.submission_id
 where a.is_current and a.status = 'completed' and c.is_scored;

-- ---------------------------------------------------------------------
-- 15. Data export (learner calls via RPC; RLS limits it to own rows)
-- ---------------------------------------------------------------------
create or replace function public.export_my_data() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'exported_at',        now(),
    'profile',            (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'preferences',        (select to_jsonb(x) from public.user_preferences x where x.user_id = auth.uid()),
    'goals',              coalesce((select jsonb_agg(x) from public.learning_goals x where x.user_id = auth.uid()), '[]'),
    'submissions',        coalesce((select jsonb_agg(x) from public.writing_submissions x where x.user_id = auth.uid()), '[]'),
    'assessments',        coalesce((select jsonb_agg(x) from public.assessment_results x where x.user_id = auth.uid()), '[]'),
    'criterion_scores',   coalesce((select jsonb_agg(x) from public.criterion_scores x where x.user_id = auth.uid()), '[]'),
    'corrections',        coalesce((select jsonb_agg(x) from public.sentence_corrections x where x.user_id = auth.uid()), '[]'),
    'vocabulary',         coalesce((select jsonb_agg(x) from public.vocabulary_records x where x.user_id = auth.uid()), '[]'),
    'grammar_weaknesses', coalesce((select jsonb_agg(x) from public.grammar_weaknesses x where x.user_id = auth.uid()), '[]'),
    'daily_tasks',        coalesce((select jsonb_agg(x) from public.daily_tasks x where x.user_id = auth.uid()), '[]'),
    'history',            coalesce((select jsonb_agg(x) from public.learning_history x where x.user_id = auth.uid()), '[]'),
    'streak',             (select to_jsonb(x) from public.daily_streaks x where x.user_id = auth.uid()),
    'achievements',       coalesce((select jsonb_agg(x) from public.user_achievements x where x.user_id = auth.uid()), '[]'),
    'exercise_attempts',  coalesce((select jsonb_agg(x) from public.exercise_attempts x where x.user_id = auth.uid()), '[]'),
    'tutor_messages',     coalesce((select jsonb_agg(x) from public.tutor_messages x where x.user_id = auth.uid()), '[]')
  )
$$;

-- auth trigger last (needs profiles, user_preferences, daily_streaks)
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
