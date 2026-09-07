create extension if not exists pgcrypto;

create table students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table class_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  notes text,
  created_at timestamptz not null default now()
);

create table assignments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  created_at timestamptz not null default now()
);

create table grade_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  score numeric not null,
  created_at timestamptz not null default now(),
  unique (student_id, assignment_id)
);

create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  session_id uuid not null references class_sessions(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late')),
  note text,
  created_at timestamptz not null default now(),
  unique (student_id, session_id)
);

create table participation_entries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  session_id uuid not null references class_sessions(id) on delete cascade,
  score numeric not null,
  created_at timestamptz not null default now(),
  unique (student_id, session_id)
);

create table business_ideas (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references students(id) on delete cascade,
  title text not null default '',
  description text not null default '',
  updated_at timestamptz not null default now()
);

create table materials (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references class_sessions(id) on delete set null,
  label text not null,
  kind text not null check (kind in ('file', 'link')),
  url text not null,
  created_at timestamptz not null default now()
);

create table grade_weights (
  category text primary key check (category in ('assignments', 'attendance', 'participation')),
  weight_percent numeric not null
);

insert into grade_weights (category, weight_percent) values
  ('assignments', 60),
  ('attendance', 20),
  ('participation', 20);

-- Row-Level Security: public read-only, authenticated (the teacher) full access.
alter table students enable row level security;
alter table class_sessions enable row level security;
alter table assignments enable row level security;
alter table grade_entries enable row level security;
alter table attendance_records enable row level security;
alter table participation_entries enable row level security;
alter table business_ideas enable row level security;
alter table materials enable row level security;
alter table grade_weights enable row level security;

create policy "public read" on students for select using (true);
create policy "teacher write" on students for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on class_sessions for select using (true);
create policy "teacher write" on class_sessions for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on assignments for select using (true);
create policy "teacher write" on assignments for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on grade_entries for select using (true);
create policy "teacher write" on grade_entries for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on attendance_records for select using (true);
create policy "teacher write" on attendance_records for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on participation_entries for select using (true);
create policy "teacher write" on participation_entries for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on business_ideas for select using (true);
create policy "teacher write" on business_ideas for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on materials for select using (true);
create policy "teacher write" on materials for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "public read" on grade_weights for select using (true);
create policy "teacher write" on grade_weights for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Storage bucket for uploaded materials.
insert into storage.buckets (id, name, public) values ('materials', 'materials', true);

create policy "public read materials bucket" on storage.objects for select using (bucket_id = 'materials');
create policy "teacher write materials bucket" on storage.objects for all
  using (bucket_id = 'materials' and auth.role() = 'authenticated')
  with check (bucket_id = 'materials' and auth.role() = 'authenticated');
