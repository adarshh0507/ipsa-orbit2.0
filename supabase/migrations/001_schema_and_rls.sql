-- ============================================================================
--  IPSA ORBIT: versioned database schema (tables, indexes, Row Level Security)
--  Safe to run again: existing tables and rows are not changed or removed.
--
--  PART A is what the app uses today. It is the same SQL as
--  supabase/study_materials.sql followed by supabase/unit_assignments.sql.
--
--  PART B is a PROPOSAL. The app does not read or write these tables yet:
--  profiles live in Supabase Auth user_metadata, and notices and the timetable
--  come from app code and storage. Check the live database with
--  supabase/sql/inspect_academic_schema.sql before running this there.
-- ============================================================================

-- ######################## PART A: in use today ##############################

-- ============================================================================
--  IPSA ORBIT 2.0  -  Study Materials portal  -  Supabase setup
--  Supabase Dashboard -> SQL Editor -> New query -> paste all of this -> Run.
--  Safe to run again (it will not duplicate anything).
-- ============================================================================

-- 1) Metadata table ----------------------------------------------------------
create table if not exists public.study_materials (
  id             uuid primary key default gen_random_uuid(),
  title          text not null check (char_length(title) between 1 and 200),
  description    text check (description is null or char_length(description) <= 2000),
  subject        text not null check (char_length(subject) between 1 and 120),
  semester       smallint not null check (semester between 1 and 8),
  branch         text not null check (char_length(branch) between 1 and 80),
  file_path      text not null unique,          -- path inside the storage bucket
  file_name      text not null,                 -- original file name shown to people
  file_ext       text not null,
  file_size      bigint not null default 0,
  mime_type      text,
  is_published   boolean not null default true,
  uploaded_by    text,
  download_count integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists study_materials_browse_idx
  on public.study_materials (semester, branch, subject);
create index if not exists study_materials_recent_idx
  on public.study_materials (created_at desc);

-- 2) Row Level Security ------------------------------------------------------
-- Signed-in students may only READ published rows. There is deliberately no
-- insert / update / delete policy: nobody using the public (anon) key can write.
-- All writes go through the app's server routes, which check the admin login
-- first and then use the secret service-role key (which bypasses RLS).
alter table public.study_materials enable row level security;

drop policy if exists "Signed-in users read published materials" on public.study_materials;
create policy "Signed-in users read published materials"
  on public.study_materials
  for select
  to authenticated
  using (is_published = true);

revoke all on public.study_materials from anon;
revoke insert, update, delete on public.study_materials from authenticated;
grant select on public.study_materials to authenticated;

-- 3) Private storage bucket --------------------------------------------------
-- public = false  ->  files can NOT be opened from a plain link. The app hands
-- out short-lived signed links only to signed-in students / admins.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'study-materials',
  'study-materials',
  false,
  52428800,   -- 50 MB per file
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'text/plain',
    'application/zip',
    'application/x-zip-compressed',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- No policies are created on storage.objects for this bucket, so the public key
-- cannot list, read, upload or delete anything in it. Uploads use one-time
-- signed upload tokens created by the server after the admin check.

-- 4) Atomic download counter (used by the server only) ------------------------
create or replace function public.bump_material_downloads(material_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.study_materials
     set download_count = download_count + 1
   where id = material_id;
$$;

revoke all on function public.bump_material_downloads(uuid) from public, anon, authenticated;
grant execute on function public.bump_material_downloads(uuid) to service_role;

-- 5) Keep updated_at fresh ----------------------------------------------------
create or replace function public.touch_study_materials()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists study_materials_touch on public.study_materials;
create trigger study_materials_touch
  before update on public.study_materials
  for each row execute function public.touch_study_materials();

-- ============================================================================
--  IPSA ORBIT 2.0  -  Units, categories and the class assignment library
--  Supabase Dashboard -> SQL Editor -> New query -> paste all of this -> Run.
--  Run supabase/study_materials.sql FIRST (it already ran if Study Materials works).
--  Safe to run again: every step checks before it changes anything, and no
--  existing row or file is touched.
-- ============================================================================

-- 1) study_materials: three new columns ---------------------------------------
-- Old rows become category 'notes', no unit, visible to both sections.
alter table public.study_materials
  add column if not exists category text not null default 'notes'
    check (category in ('notes', 'pyq', 'important', 'slides', 'lab_manual', 'reference'));

alter table public.study_materials
  add column if not exists unit smallint
    check (unit is null or unit between 1 and 5);

alter table public.study_materials
  add column if not exists section text not null default 'Both'
    check (section in ('DS-1', 'DS-2', 'Both'));

create index if not exists study_materials_unit_idx
  on public.study_materials (subject, unit, category);

-- 2) Class assignment library ----------------------------------------------------
-- One row per assignment. Questions, solution and reference are three separate
-- files in the same private bucket ("study-materials"); only the question file is required.
create table if not exists public.class_assignments (
  id                uuid primary key default gen_random_uuid(),
  title             text not null check (char_length(title) between 1 and 200),
  subject           text not null check (char_length(subject) between 1 and 120),
  unit              smallint not null check (unit between 1 and 5),
  semester          smallint not null check (semester between 1 and 8),
  branch            text not null check (char_length(branch) between 1 and 80),
  section           text not null default 'Both' check (section in ('DS-1', 'DS-2', 'Both')),
  assignment_number integer not null check (assignment_number between 1 and 99),
  instructions      text check (instructions is null or char_length(instructions) <= 3000),
  due_date          date,

  question_path     text not null unique,
  question_name     text not null,
  question_ext      text not null,
  question_size     bigint not null default 0,

  solution_path     text unique,
  solution_name     text,
  solution_ext      text,
  solution_size     bigint,

  reference_path    text unique,
  reference_name    text,
  reference_ext     text,
  reference_size    bigint,

  is_published      boolean not null default true,
  uploaded_by       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists class_assignments_browse_idx
  on public.class_assignments (subject, unit, assignment_number);
create index if not exists class_assignments_recent_idx
  on public.class_assignments (created_at desc);

-- 3) Row Level Security (same rules as study_materials) -----------------------------
-- Signed-in students may only READ published rows. Nobody using the public key can write.
-- Every write goes through the app's server routes after the admin check.
alter table public.class_assignments enable row level security;

drop policy if exists "Signed-in users read published assignments" on public.class_assignments;
create policy "Signed-in users read published assignments"
  on public.class_assignments
  for select
  to authenticated
  using (is_published = true);

revoke all on public.class_assignments from anon;
revoke insert, update, delete on public.class_assignments from authenticated;
grant select on public.class_assignments to authenticated;

-- 4) Keep updated_at fresh (re-uses the function from study_materials.sql) ----------
drop trigger if exists class_assignments_touch on public.class_assignments;
create trigger class_assignments_touch
  before update on public.class_assignments
  for each row execute function public.touch_study_materials();

-- ################### PART B: proposed, not used yet #########################

-- Student profiles: each student sees and edits only their own row. "role" is
-- not in the column grants, so nobody can make themselves an admin.
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  first_name     text not null check (char_length(first_name) between 1 and 40),
  last_name      text not null check (char_length(last_name) between 1 and 40),
  role           text not null default 'student' check (role in ('student', 'admin')),
  year           smallint check (year between 1 and 4),
  semester       smallint check (semester between 1 and 8),
  section        text not null check (section in ('DS-1', 'DS-2')),
  contact_email  text,
  enrollment_no  text,
  computer_code  text,
  photo_url      text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.announcements (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 1 and 200),
  description     text not null default '',
  category        text not null default 'general'
    check (category in ('general', 'class_update', 'exam', 'assignment_reminder', 'urgent')),
  priority        text not null default 'normal' check (priority in ('normal', 'high', 'urgent')),
  target_section  text not null default 'Both' check (target_section in ('DS-1', 'DS-2', 'Both')),
  notice_date     date not null default current_date,
  is_pinned       boolean not null default false,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists announcements_recent_idx
  on public.announcements (is_pinned desc, notice_date desc);

create table if not exists public.timetable_weeks (
  id           uuid primary key default gen_random_uuid(),
  section      text not null check (section in ('DS-1', 'DS-2')),
  week_number  integer not null check (week_number >= 1),
  start_date   date not null,
  end_date     date not null check (end_date >= start_date),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  created_at   timestamptz not null default now(),
  unique (section, start_date)
);

create table if not exists public.timetable_slots (
  id            uuid primary key default gen_random_uuid(),
  week_id       uuid not null references public.timetable_weeks (id) on delete cascade,
  day_of_week   text not null
    check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday')),
  start_time    time not null,
  end_time      time not null check (end_time > start_time),
  subject_code  text not null,
  faculty_name  text,
  room          text,
  slot_type     text not null default 'lecture' check (slot_type in ('lecture', 'lab', 'tutorial'))
);
create index if not exists timetable_slots_week_idx
  on public.timetable_slots (week_id, day_of_week, start_time);

alter table public.profiles        enable row level security;
alter table public.announcements   enable row level security;
alter table public.timetable_weeks enable row level security;
alter table public.timetable_slots enable row level security;

revoke all on public.profiles, public.announcements, public.timetable_weeks, public.timetable_slots
  from anon, authenticated;
grant select on public.profiles, public.announcements, public.timetable_weeks, public.timetable_slots
  to authenticated;
grant insert (id, first_name, last_name, year, semester, section, contact_email, enrollment_no, computer_code, photo_url),
      update (first_name, last_name, year, semester, section, contact_email, enrollment_no, computer_code, photo_url, updated_at)
  on public.profiles to authenticated;

drop policy if exists "Students read own profile" on public.profiles;
create policy "Students read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "Students create own profile" on public.profiles;
create policy "Students create own profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "Students update own profile" on public.profiles;
create policy "Students update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "Signed-in users read published announcements" on public.announcements;
create policy "Signed-in users read published announcements" on public.announcements
  for select to authenticated using (is_published);

drop policy if exists "Signed-in users read published weeks" on public.timetable_weeks;
create policy "Signed-in users read published weeks" on public.timetable_weeks
  for select to authenticated using (status = 'published');

drop policy if exists "Signed-in users read published slots" on public.timetable_slots;
create policy "Signed-in users read published slots" on public.timetable_slots
  for select to authenticated using (
    exists (select 1 from public.timetable_weeks w where w.id = week_id and w.status = 'published')
  );
