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
