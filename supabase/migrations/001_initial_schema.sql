-- Niteesh Command Center - Initial PostgreSQL Schema & Row Level Security
-- Run this migration in your Supabase SQL Editor or via Supabase CLI.

create extension if not exists "pgcrypto";

-- Helper trigger for updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$ language plpgsql;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Niteesh',
  avatar_url text,
  semester text default 'Semester 1',
  degree text default 'B.Tech Computer Science',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. USER SETTINGS
create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  timezone text not null default 'Asia/Kolkata',
  week_start_day text not null default 'monday' check (week_start_day in ('monday', 'sunday')),
  daily_study_target_hours numeric(4,2) not null default 6.0,
  default_focus_minutes integer not null default 25,
  date_format text not null default 'DD/MM/YYYY',
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  browser_notifications boolean not null default false,
  exam_reminders boolean not null default true,
  task_reminders boolean not null default true,
  habit_reminders boolean not null default true,
  sound_enabled boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. SUBJECTS
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text,
  semester text default 'Current',
  professor text,
  credits numeric(3,1) default 4,
  syllabus text,
  topics jsonb not null default '[]'::jsonb,
  weak_topics jsonb not null default '[]'::jsonb,
  marks_obtained numeric(6,2),
  total_marks numeric(6,2),
  color text default '#dc2626',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. MONTHLY GOALS
create table if not exists public.monthly_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  month_key text not null, -- YYYY-MM
  category text not null default 'Academic',
  subject_id uuid references public.subjects(id) on delete set null,
  target_study_hours numeric(6,2) default 0,
  deadline date,
  milestones jsonb not null default '[]'::jsonb,
  subtasks jsonb not null default '[]'::jsonb,
  reflection text,
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'overdue', 'archived')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. WEEKLY TARGETS
create table if not exists public.weekly_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  monthly_goal_id uuid references public.monthly_goals(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  category text not null default 'Academic',
  start_date date not null,
  deadline date not null,
  target_quantity numeric(8,2) not null default 1,
  completed_quantity numeric(8,2) not null default 0,
  unit text not null default 'tasks',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'in_progress' check (status in ('pending', 'in_progress', 'completed', 'carried_forward')),
  review_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. EXAMS
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  name text not null,
  subject_name text not null,
  exam_date date not null,
  exam_time text,
  total_marks numeric(6,2) default 100,
  target_marks numeric(6,2),
  actual_marks numeric(6,2),
  exam_type text not null default 'End-semester',
  syllabus text,
  practice_questions_done integer not null default 0,
  mock_scores jsonb not null default '[]'::jsonb,
  weak_topics jsonb not null default '[]'::jsonb,
  notes text,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 7. EXAM TOPICS
create table if not exists public.exam_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  revised boolean not null default false,
  is_weak boolean not null default false,
  estimated_hours numeric(4,1) not null default 1.5,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. TASKS (used in Today Planner, Priority Matrix, Weekly/Monthly sync, Calendar)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  weekly_target_id uuid references public.weekly_targets(id) on delete set null,
  monthly_goal_id uuid references public.monthly_goals(id) on delete set null,
  exam_id uuid references public.exams(id) on delete set null,
  title text not null,
  description text,
  category text not null default 'Programming',
  subject_name text,
  scheduled_date date,
  start_time text, -- HH:MM
  end_time text,   -- HH:MM
  estimated_minutes integer not null default 60,
  actual_minutes integer not null default 0,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  quadrant text not null default 'q2' check (quadrant in ('q1', 'q2', 'q3', 'q4')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed', 'deferred')),
  completed boolean not null default false,
  completed_at timestamptz,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 9. SCHEDULES (Reusable Daily Templates & Time-block presets)
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  template_type text not null default 'custom',
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 10. GOALS (Hierarchical Goal Management: Daily -> Long-term)
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'Academic',
  horizon text not null default 'monthly' check (horizon in ('daily', 'weekly', 'monthly', 'semester', 'yearly', 'long_term')),
  deadline date,
  milestones jsonb not null default '[]'::jsonb,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  related_task_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. FOCUS SESSIONS
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  exam_id uuid references public.exams(id) on delete set null,
  mode text not null default 'pomodoro',
  objective text,
  planned_minutes integer not null default 25,
  actual_minutes integer not null default 25,
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz not null default timezone('utc', now()),
  session_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 12. CODING PROBLEMS
create table if not exists public.coding_problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_name text not null,
  problem_url text,
  platform text not null default 'Codeforces',
  difficulty text not null default 'Medium',
  rating integer,
  topic text not null default 'Arrays',
  date_solved date not null default current_date,
  time_taken_minutes integer default 30,
  solved_independently boolean not null default true,
  needs_revision boolean not null default false,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 13. HABITS
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  habit_type text not null default 'boolean' check (habit_type in ('boolean', 'quantity')),
  target_value numeric(6,2) not null default 1,
  unit text default 'times',
  category text default 'Personal',
  archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 14. HABIT ENTRIES
create table if not exists public.habit_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  entry_date date not null,
  value numeric(6,2) not null default 0,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique(habit_id, entry_date)
);

-- 15. NOTES
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  content text not null default '',
  category text not null default 'Study notes',
  tags jsonb not null default '[]'::jsonb,
  pinned boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 16. RESEARCH ENTRIES (Farming Research Workspace)
create table if not exists public.research_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  entry_type text not null default 'Observation' check (entry_type in ('Experiment', 'Observation', 'Literature', 'Future Research', 'Field Note')),
  crop_or_topic text,
  hypothesis text,
  observations text not null default '',
  conclusions text,
  tags jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 17. DAILY REVIEWS
create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  review_date date not null,
  completed_summary text not null default '',
  incomplete_summary text not null default '',
  learned text not null default '',
  distractions text not null default '',
  improve_tomorrow text not null default '',
  tomorrow_mit text not null default '',
  productivity_score integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique(user_id, review_date)
);

-- 18. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  kind text not null default 'info' check (kind in ('exam', 'task', 'focus', 'habit', 'target', 'goal', 'info')),
  read boolean not null default false,
  action_href text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- INDEXES
create index if not exists idx_tasks_user_date on public.tasks(user_id, scheduled_date);
create index if not exists idx_exams_user_date on public.exams(user_id, exam_date);
create index if not exists idx_focus_user_date on public.focus_sessions(user_id, session_date);
create index if not exists idx_coding_user_date on public.coding_problems(user_id, date_solved);
create index if not exists idx_habit_entries_user_date on public.habit_entries(user_id, entry_date);
create index if not exists idx_notes_user_updated on public.notes(user_id, updated_at desc);

-- ENABLE RLS ON ALL TABLES
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.subjects enable row level security;
alter table public.monthly_goals enable row level security;
alter table public.weekly_targets enable row level security;
alter table public.exams enable row level security;
alter table public.exam_topics enable row level security;
alter table public.tasks enable row level security;
alter table public.schedules enable row level security;
alter table public.goals enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.coding_problems enable row level security;
alter table public.habits enable row level security;
alter table public.habit_entries enable row level security;
alter table public.notes enable row level security;
alter table public.research_entries enable row level security;
alter table public.daily_reviews enable row level security;
alter table public.notifications enable row level security;

-- RLS POLICIES (Strict user ownership)
create policy "Users manage own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "Users manage own settings" on public.user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own subjects" on public.subjects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own monthly_goals" on public.monthly_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own weekly_targets" on public.weekly_targets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own exams" on public.exams for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own exam_topics" on public.exam_topics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own tasks" on public.tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own schedules" on public.schedules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own goals" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own focus_sessions" on public.focus_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own coding_problems" on public.coding_problems for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own habits" on public.habits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own habit_entries" on public.habit_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own notes" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own research_entries" on public.research_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own daily_reviews" on public.daily_reviews for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own notifications" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Auto-create profile & settings on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Niteesh'))
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
