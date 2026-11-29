"""Validate an Excel timetable workbook and export normalized JSON records.

This is an import-preparation utility only. The production timetable remains
owned by the existing TypeScript schedule/calendar modules until an explicit,
reviewed migration workflow is implemented.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Any

from common import write_report

ALIASES = {
    "section": {"section", "class", "batch", "division"},
    "day": {"day", "weekday"},
    "period": {"period", "lecture", "slot", "block"},
    "subject": {"subject", "course", "paper", "class_name"},
    "faculty": {"faculty", "teacher", "instructor"},
    "room": {"room", "classroom", "venue"},
    "start_time": {"start_time", "start", "from"},
    "end_time": {"end_time", "end", "to"},
}
VALID_DAYS = {"monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"}


def normalize_header(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", "_", str(value or "").strip().lower()).strip("_")


def validate_workbook(path: Path) -> dict[str, Any]:
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise RuntimeError("Missing dependency. Install with: python -m pip install -r requirements-python.txt") from exc
    if not path.is_file() or path.suffix.lower() not in {".xlsx", ".xlsm"}:
        raise ValueError("Input must be an existing .xlsx or .xlsm workbook")

    workbook = load_workbook(path, read_only=True, data_only=True)
    records: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    for sheet in workbook.worksheets:
        rows = sheet.iter_rows(values_only=True)
        header_row = next(rows, None)
        if not header_row:
            warnings.append({"sheet": sheet.title, "message": "Empty worksheet skipped"})
            continue
        raw_headers = [normalize_header(v) for v in header_row]
        columns: dict[str, int] = {}
        for field, aliases in ALIASES.items():
            matches = [i for i, header in enumerate(raw_headers) if header in aliases]
            if matches:
                columns[field] = matches[0]
        missing = [name for name in ("section", "day", "period", "subject") if name not in columns]
        if missing:
            errors.append({"sheet": sheet.title, "row": 1, "message": f"Missing required columns: {', '.join(missing)}"})
            continue
        for row_number, values in enumerate(rows, start=2):
            if not any(value is not None and str(value).strip() for value in values):
                continue
            item = {field: (str(values[index]).strip() if index < len(values) and values[index] is not None else "") for field, index in columns.items()}
            row_errors = []
            for required in ("section", "day", "period", "subject"):
                if not item.get(required):
                    row_errors.append(f"{required} is empty")
            if item.get("day") and item["day"].lower() not in VALID_DAYS:
                row_errors.append(f"Unknown day '{item['day']}'")
            if row_errors:
                errors.append({"sheet": sheet.title, "row": row_number, "message": "; ".join(row_errors)})
                continue
            item["day"] = item["day"].title()
            item["sheet"] = sheet.title
            item["source_row"] = row_number
            records.append(item)
    workbook.close()

    seen: set[tuple[str, str, str]] = set()
    for item in records:
        key = (item["section"].casefold(), item["day"].casefold(), item["period"].casefold())
        if key in seen:
            errors.append({"sheet": item["sheet"], "row": item["source_row"], "message": "Duplicate section/day/period entry"})
        seen.add(key)
    return {"valid": not errors, "source": path.name, "record_count": len(records), "records": records, "errors": errors, "warnings": warnings}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--output", help="JSON report path; defaults to stdout")
    args = parser.parse_args()
    try:
        report = validate_workbook(args.workbook)
    except (ValueError, RuntimeError, OSError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    write_report(report, args.output)
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
