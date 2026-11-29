"""Validate a CSV inventory of study-note files; does not upload or move files."""
from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path
from typing import Any

from common import write_report

REQUIRED = {"title", "subject", "semester", "branch", "unit", "file_name"}


def validate_notes_csv(path: Path) -> dict[str, Any]:
    if not path.is_file() or path.suffix.lower() != ".csv":
        raise ValueError("Input must be an existing .csv file")
    records: list[dict[str, str]] = []
    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str, str, str]] = set()
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        headers = {str(h or "").strip().lower() for h in (reader.fieldnames or [])}
        missing = sorted(REQUIRED - headers)
        if missing:
            raise ValueError(f"Missing required columns: {', '.join(missing)}")
        for row_number, row in enumerate(reader, start=2):
            item = {str(k or "").strip().lower(): str(v or "").strip() for k, v in row.items()}
            row_errors = []
            for field in REQUIRED:
                if not item.get(field):
                    row_errors.append(f"{field} is empty")
            semester = item.get("semester", "")
            if semester and (not semester.isdigit() or not 1 <= int(semester) <= 8):
                row_errors.append("semester must be an integer between 1 and 8")
            unit = item.get("unit", "")
            if unit and (not unit.isdigit() or int(unit) < 1):
                row_errors.append("unit must be a positive integer")
            key = tuple(item.get(k, "").casefold() for k in ("subject", "semester", "branch", "unit", "file_name"))
            if key in seen:
                row_errors.append("duplicate subject/semester/branch/unit/file_name record")
            seen.add(key)
            if row_errors:
                errors.append({"row": row_number, "message": "; ".join(row_errors)})
            else:
                records.append(item)
            if item.get("file_name") and Path(item["file_name"]).name != item["file_name"]:
                warnings.append({"row": row_number, "message": "file_name contains a path; store only the original filename"})
    return {"valid": not errors, "source": path.name, "record_count": len(records), "records": records, "errors": errors, "warnings": warnings}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    parser.add_argument("--output")
    args = parser.parse_args()
    try:
        report = validate_notes_csv(args.csv_file)
    except (ValueError, OSError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    write_report(report, args.output)
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
