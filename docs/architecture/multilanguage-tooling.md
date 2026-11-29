# IPSA ORBIT 2.0 — Multi-language tooling architecture

## Existing application (preserved)

- **Next.js / React / TypeScript:** primary web application, UI, server routes, authentication integration and application logic.
- **Supabase / PostgreSQL:** existing database, authentication and storage integration.
- **Vercel:** existing web deployment target.
- **CSS / Tailwind:** existing presentation layer.
- **IPSI timetable engine:** `src/lib/classSchedule.ts` and `src/lib/ipsi/calendar.ts` remain the authoritative timetable implementation. IPSI reuses the same schedule logic as the timetable UI.

## Added Python utilities

Python scripts under `scripts/python/` are offline/admin-side data preparation tools. They validate Excel/CSV inputs and produce JSON reports. They do not connect to production Supabase, publish timetable changes, upload notes, or run inside Vercel serverless functions.

This boundary is intentional: it avoids a second timetable source of truth and prevents a local utility from silently changing production data.

## SQL / PostgreSQL

The repository already contains `supabase/study_materials.sql`, which defines the study-materials table, indexes, RLS policy, private storage bucket and database functions. The new `supabase/sql/inspect_academic_schema.sql` is read-only and helps inspect the current schema, policies and routines before any additional migrations are designed.

No production schema migration is added by this enhancement because the existing schema must be inspected against the live Supabase project before altering it.

## Data flow

1. An administrator exports an approved timetable or notes inventory.
2. A maintainer runs the appropriate Python validator locally.
3. The tool produces a JSON report with normalized records, warnings and errors.
4. A maintainer reviews the report and manually applies approved changes through the existing, authenticated application workflow.
5. The production timetable continues to be served by the existing TypeScript modules until a separately reviewed database-backed timetable migration is approved.

## Local setup

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements-python.txt
python -m unittest discover -s scripts/python/tests -v
```

See `scripts/python/README.md` for command examples and input formats.

## Security and operational boundaries

- Never commit `.env` files, API keys, service-role keys, database passwords or student personal data.
- The Python utilities accept local files only and do not perform network requests.
- SQL inspection queries are read-only.
- Do not add or run production migrations until the live schema, ownership and RLS policies have been reviewed.
- A JSON validation report is not an authorization to import data. Use the existing authenticated admin workflow.
