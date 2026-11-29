# IPSA ORBIT Python academic tools

These scripts are optional administrative utilities. They do not run as part of the Next.js/Vercel application and do not change the live Supabase data automatically.

## Setup

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements-python.txt
```

## Timetable workbook validation

```bash
python scripts/python/process_timetable.py path/to/timetable.xlsx --output ./tmp/timetable-validation.json
```

The workbook must have a header row. The validator recognizes common aliases for `section`, `day`, `period`, and `subject`; optional columns include `faculty`, `room`, `start_time`, and `end_time`. It validates and exports records only; it does not replace `src/lib/classSchedule.ts` or publish changes to production.

## Notes metadata validation

Prepare a CSV with columns `title,subject,semester,branch,unit,file_name` and run:

```bash
python scripts/python/process_notes_metadata.py path/to/notes.csv --output ./tmp/notes-validation.json
```

## General academic CSV validation

```bash
python scripts/python/validate_academic_data.py path/to/academic-data.csv --output ./tmp/academic-validation.json
```

All tools return a non-zero exit code when validation errors are found. Output reports contain row numbers and actionable messages. Do not put secrets or private student records in sample files or commit them to Git.
