-- Listening Academy (WriteRight), part 1: lessons, questions, answer keys, attempts,
-- vocabulary and personal learning data. All tables are prefixed listening_.
-- Answer keys are readable by staff only; students get them back from
-- listening_submit() after they hand in an attempt.

-- Categories -----------------------------------------------------------------
create table public.listening_categories (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 60),
  description text not null default '' check (char_length(description) <= 300),
  icon text not null default '🎧' check (char_length(icon) <= 8),
  sort int not null default 0
);

-- Lessons ------------------------------------------------------------------------
create table public.listening_lessons (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 160),
  summary text not null default '' check (char_length(summary) <= 600),
  level text not null check (level in ('A1','A2','B1','B2','C1','C2')),
  duration_band text not null check (duration_band in ('short','medium','long','extended')),
  duration_sec int not null default 0 check (duration_sec between 0 and 7200),
  content_type text not null check (content_type in
    ('conversation','interview','story','podcast','news','documentary','lecture','debate','monologue','dictation','exam')),
  accent text not null default 'british' check (accent in
    ('british','american','australian','canadian','irish','scottish','new_zealand','south_african','international','mixed')),
  speakers jsonb not null default '[]'::jsonb,       -- [{"id":"A","name":"Lola","role":"host","accent":"british"}]
  exam text check (exam in ('ielts','b1_preliminary','b2_first','c1_advanced','c2_proficiency')),
  media jsonb not null default '{}'::jsonb,          -- {"kind":"audio|video|embed","url":..,"synthetic":true,"credit":..,"license":..,"source_url":..}
  cues jsonb not null default '[]'::jsonb,           -- sentence timings without text: [{"start":0,"end":3.2,"speaker":"A"}]
  sections jsonb not null default '[]'::jsonb,       -- [{"title":"Part 1","start":0,"end":150}]
  pre_listening jsonb not null default '{}'::jsonb,  -- {"intro":..,"warmup":[..],"prediction":[..]}
  post_listening jsonb not null default '{}'::jsonb, -- {"discussion":[..],"speaking":[..],"writing":..,"critical":[..]}
  settings jsonb not null default '{}'::jsonb,       -- {"exam_max_plays":2,"exam_allow_pause":false,"transcript":"after","time_limit_sec":null}
  difficulty int not null default 3 check (difficulty between 1 and 5),
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  qa jsonb not null default '{}'::jsonb,             -- quality checklist, see listening_qa_ok()
  featured boolean not null default false,
  ai_generated boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listening_lessons_status on public.listening_lessons (status, level, duration_band);
create trigger listening_lessons_touch before update on public.listening_lessons
for each row execute function public.listening_touch();

create table public.listening_lesson_categories (
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  category text not null references public.listening_categories (slug) on update cascade on delete cascade,
  primary key (lesson_id, category)
);
create index listening_lesson_categories_cat on public.listening_lesson_categories (category);

-- Transcripts live apart from lessons so that the database, not the page, decides
-- when a student may read them (settings.transcript: before | after | teacher | hidden).
create table public.listening_transcripts (
  lesson_id bigint primary key references public.listening_lessons (id) on delete cascade,
  segments jsonb not null default '[]'::jsonb        -- [{"start":0,"end":3.2,"speaker":"A","text":"..."}]
);

-- Questions and answer keys ------------------------------------------------------
create table public.listening_questions (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  position int not null default 0,
  section int,                                      -- index into lesson.sections, optional
  type text not null check (type in (
    'multiple_choice','true_false_not_given','gap_fill','sentence_completion','note_completion',
    'summary_completion','matching_speakers','matching_information','matching_headings','short_answer',
    'dictation','ordering','speaker_attitude','number_recognition','multiple_matching')),
  prompt text not null check (char_length(prompt) between 1 and 2000),
  data jsonb not null default '{}'::jsonb,          -- shown to students; never holds answers
  points numeric(6,2) not null default 1 check (points > 0 and points <= 20),  -- per item
  created_at timestamptz not null default now()
);
create index listening_questions_lesson on public.listening_questions (lesson_id, position);

create table public.listening_answer_keys (
  question_id bigint primary key references public.listening_questions (id) on delete cascade,
  answer jsonb not null,                            -- {"items":{"1":["b"]}} | {"items":{"1":["word","alt"]}} | {"order":[..]} | {"text":".."}
  explanation text not null default '' check (char_length(explanation) <= 2000),
  case_sensitive boolean not null default false
);

-- Attempts -------------------------------------------------------------------------
create table public.listening_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  assignment_id bigint,
  mode text not null default 'practice' check (mode in ('practice','exam','intensive')),
  responses jsonb not null default '{}'::jsonb,
  results jsonb not null default '{}'::jsonb,
  score numeric(8,2) not null default 0,
  max_score numeric(8,2) not null default 0,
  percent numeric(5,2) not null default 0,
  listened_sec int not null default 0 check (listened_sec between 0 and 14400),
  submitted_at timestamptz not null default now()
);
create index listening_attempts_user on public.listening_attempts (user_id, submitted_at desc);
create index listening_attempts_lesson on public.listening_attempts (lesson_id);

-- Vocabulary ------------------------------------------------------------------------
create table public.listening_vocab (
  id bigint generated always as identity primary key,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  position int not null default 0,
  word text not null check (char_length(word) between 1 and 80),
  pos text not null default '' check (char_length(pos) <= 30),
  definition text not null default '' check (char_length(definition) <= 400),
  uzbek text not null default '' check (char_length(uzbek) <= 200),
  example text not null default '' check (char_length(example) <= 400),
  ipa text not null default '' check (char_length(ipa) <= 80),
  collocations text[] not null default '{}',
  cefr text check (cefr in ('A1','A2','B1','B2','C1','C2')),
  approved boolean not null default false
);
create index listening_vocab_lesson on public.listening_vocab (lesson_id, position);

create table public.listening_saved_words (
  user_id uuid not null references public.profiles (id) on delete cascade,
  vocab_id bigint not null references public.listening_vocab (id) on delete cascade,
  favourite boolean not null default false,
  box int not null default 0 check (box between 0 and 5),   -- Leitner box
  due_at timestamptz not null default now(),
  reviews int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, vocab_id)
);

create table public.listening_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.listening_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  position_sec int not null default 0 check (position_sec between 0 and 14400),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- Row level security -------------------------------------------------------------------
alter table public.listening_categories enable row level security;
alter table public.listening_lessons enable row level security;
alter table public.listening_lesson_categories enable row level security;
alter table public.listening_questions enable row level security;
alter table public.listening_transcripts enable row level security;
alter table public.listening_answer_keys enable row level security;
alter table public.listening_attempts enable row level security;
alter table public.listening_vocab enable row level security;
alter table public.listening_saved_words enable row level security;
alter table public.listening_bookmarks enable row level security;
alter table public.listening_progress enable row level security;

create or replace function public.listening_lesson_visible(p_lesson bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listening_lessons l where l.id = p_lesson
                 and (l.status = 'published' or public.listening_is_staff()))
$$;

create policy lc_read on public.listening_categories for select to authenticated using (true);
create policy lc_admin on public.listening_categories for all to authenticated
  using (public.listening_is_admin()) with check (public.listening_is_admin());

create policy ll_read on public.listening_lessons for select to authenticated
  using (status = 'published' or public.listening_is_staff());
create policy llc_read on public.listening_lesson_categories for select to authenticated
  using (public.listening_lesson_visible(lesson_id));
create policy lq_read on public.listening_questions for select to authenticated
  using (public.listening_lesson_visible(lesson_id));
create policy lt_read on public.listening_transcripts for select to authenticated
  using (public.listening_is_staff() or exists (
    select 1 from public.listening_lessons l where l.id = lesson_id and l.status = 'published'
      and (coalesce(l.settings ->> 'transcript', 'after') = 'before'
           or (coalesce(l.settings ->> 'transcript', 'after') = 'after' and exists (
                select 1 from public.listening_attempts a where a.lesson_id = l.id and a.user_id = auth.uid())))));
create policy lak_staff on public.listening_answer_keys for select to authenticated using (public.listening_is_staff());
create policy lv_read on public.listening_vocab for select to authenticated
  using ((approved and public.listening_lesson_visible(lesson_id)) or public.listening_is_staff());

create policy la_read on public.listening_attempts for select to authenticated
  using (user_id = auth.uid() or public.listening_is_staff());

create policy lsw_own on public.listening_saved_words for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy lb_own on public.listening_bookmarks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.listening_lesson_visible(lesson_id));
create policy lp_own on public.listening_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.listening_lesson_visible(lesson_id));

-- Staff edit content through the functions in part 3; nothing here grants writes on
-- lessons, questions, keys, vocab or attempts.
