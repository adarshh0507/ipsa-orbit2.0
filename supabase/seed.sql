-- Made-up sample data for a LOCAL or throwaway database. Do not run on production:
-- the file paths below point to no real files, so downloads of these rows fail.
-- Run after migrations/001_schema_and_rls.sql. Safe to run again.

insert into public.study_materials (title, subject, semester, branch, unit, category, file_path, file_name, file_ext)
values ('[Sample] Matrices notes', 'Linear Algebra', 1, 'Data Science', 1, 'notes', 'sample/matrices.pdf', 'matrices.pdf', 'pdf')
on conflict (file_path) do nothing;

insert into public.class_assignments (title, subject, unit, semester, branch, assignment_number, question_path, question_name, question_ext)
values ('[Sample] Assignment 1', 'Linear Algebra', 1, 1, 'Data Science', 1, 'sample/assignment-1.pdf', 'assignment-1.pdf', 'pdf')
on conflict (question_path) do nothing;

insert into public.announcements (id, title, description, category)
values ('00000000-0000-4000-8000-000000000001', '[Sample] Welcome', 'This is sample data.', 'general')
on conflict (id) do nothing;

insert into public.timetable_weeks (id, section, week_number, start_date, end_date, status)
values ('00000000-0000-4000-8000-000000000002', 'DS-1', 1, '2027-01-04', '2027-01-09', 'published')
on conflict do nothing;

insert into public.timetable_slots (id, week_id, day_of_week, start_time, end_time, subject_code, faculty_name, room)
values ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Monday', '09:45', '10:45', 'SAMPLE101', 'Sample Faculty', 'Room 1')
on conflict (id) do nothing;
