-- Listening Academy (WriteRight), part 2: points, badges, classes, assignments,
-- teacher feedback and notifications.

create table public.listening_points (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount int not null check (amount between -1000 and 1000),
  reason text not null check (reason in ('lesson_complete','improvement','difficult','daily','streak','vocab','badge')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref)          -- the same thing never pays twice
);
create index listening_points_time on public.listening_points (created_at);
create index listening_points_user on public.listening_points (user_id);

create table public.listening_badges (
  code text primary key,
  name text not null,
  description text not null,
  icon text not null default '🏅',
  sort int not null default 0
);

create table public.listening_user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null references public.listening_badges (code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);

create table public.listening_classes (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 80),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  join_code text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  created_at timestamptz not null default now()
);

create table public.listening_class_members (
  class_id bigint not null references public.listening_classes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index listening_class_members_user on public.listening_class_members (user_id);

create table public.listening_assignments (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.listening_classes (id) on delete cascade,
  lesson_id bigint not null references public.listening_lessons (id) on delete cascade,
  mode text not null default 'practice' check (mode in ('practice','exam','intensive')),
  due_at timestamptz,
  note text not null default '' check (char_length(note) <= 500),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index listening_assignments_class on public.listening_assignments (class_id);
alter table public.listening_attempts
  add constraint listening_attempts_assignment_fk foreign key (assignment_id)
  references public.listening_assignments (id) on delete set null;

create table public.listening_feedback (
  id bigint generated always as identity primary key,
  attempt_id bigint not null references public.listening_attempts (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index listening_feedback_attempt on public.listening_feedback (attempt_id);

create table public.listening_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('assignment','feedback','badge','lesson')),
  body text not null check (char_length(body) <= 300),
  link text not null default '' check (link = '' or link ~ '^/listening'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index listening_notifications_user on public.listening_notifications (user_id, created_at desc);

alter table public.listening_points enable row level security;
alter table public.listening_badges enable row level security;
alter table public.listening_user_badges enable row level security;
alter table public.listening_classes enable row level security;
alter table public.listening_class_members enable row level security;
alter table public.listening_assignments enable row level security;
alter table public.listening_feedback enable row level security;
alter table public.listening_notifications enable row level security;

create or replace function public.listening_in_class(p_class bigint, uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listening_class_members m where m.class_id = p_class and m.user_id = uid)
      or exists (select 1 from public.listening_classes c where c.id = p_class and c.teacher_id = uid)
$$;

create or replace function public.listening_teaches(p_user uuid, uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select public.listening_is_admin(uid) or exists (
    select 1 from public.listening_class_members m join public.listening_classes c on c.id = m.class_id
    where m.user_id = p_user and c.teacher_id = uid)
$$;

-- Points and badges are public inside the site (leaderboards); writes only through functions.
create policy lpt_read on public.listening_points for select to authenticated using (true);
create policy lbg_read on public.listening_badges for select to authenticated using (true);
create policy lub_read on public.listening_user_badges for select to authenticated using (true);

create policy lcl_read on public.listening_classes for select to authenticated
  using (teacher_id = auth.uid() or public.listening_is_admin() or public.listening_in_class(id));
create policy lcm_read on public.listening_class_members for select to authenticated
  using (user_id = auth.uid() or public.listening_is_admin()
         or exists (select 1 from public.listening_classes c where c.id = class_id and c.teacher_id = auth.uid()));
create policy las_read on public.listening_assignments for select to authenticated
  using (public.listening_is_admin() or public.listening_in_class(class_id));
create policy lfb_read on public.listening_feedback for select to authenticated
  using (teacher_id = auth.uid() or public.listening_is_admin()
         or exists (select 1 from public.listening_attempts a where a.id = attempt_id and a.user_id = auth.uid()));
create policy lnt_own on public.listening_notifications for select to authenticated using (user_id = auth.uid());
create policy lnt_mark on public.listening_notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Teachers see attempts of students in their classes (admins see all).
alter policy la_read on public.listening_attempts
  using (user_id = auth.uid() or public.listening_teaches(user_id));
