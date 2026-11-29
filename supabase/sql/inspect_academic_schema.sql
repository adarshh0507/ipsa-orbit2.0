-- IPSA ORBIT: read-only PostgreSQL/Supabase schema inspection helpers.
-- Run in Supabase SQL Editor before proposing any schema changes.
-- These queries do not create, update, or delete application data.

-- 1. Existing public tables and approximate row counts.
select schemaname, tablename
from pg_catalog.pg_tables
where schemaname = 'public'
order by tablename;

-- 2. Columns, types, nullability and defaults for public tables.
select table_name, ordinal_position, column_name, data_type,
       is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

-- 3. Existing RLS status.
select n.nspname as schema_name,
       c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 4. Existing policies.
select schemaname, tablename, policyname, permissive,
       roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 5. Existing SQL and PL/pgSQL functions in public schema.
select routine_name, routine_type, data_type
from information_schema.routines
where routine_schema = 'public'
order by routine_name;
