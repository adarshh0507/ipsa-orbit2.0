"""Validate a generic academic CSV without modifying application data."""
from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path
from typing import Any

from common import write_report

REQUIRED = {"subject", "semester", "branch"}


def validate_csv(path: Path) -> dict[str, Any]:
    if not path.is_file() or path.suffix.lower() != ".csv":
        raise ValueError("Input must be an existing .csv file")
    errors: list[dict[str, Any]] = []
    records: list[dict[str, str]] = []
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        headers = {str(h or "").strip().lower() for h in (reader.fieldnames or [])}
        missing = sorted(REQUIRED - headers)
        if missing:
            raise ValueError(f"Missing required columns: {', '.join(missing)}")
        for row_number, row in enumerate(reader, start=2):
            normalized = {str(k or "").strip().lower(): str(v or "").strip() for k, v in row.items()}
            row_errors = []
            for field in REQUIRED:
                if not normalized.get(field):
                    row_errors.append(f"{field} is empty")
            semester = normalized.get("semester", "")
            if semester and (not semester.isdigit() or not 1 <= int(semester) <= 8):
                row_errors.append("semester must be an integer between 1 and 8")
            if row_errors:
                errors.append({"row": row_number, "message": "; ".join(row_errors)})
            else:
                records.append(normalized)
    return {"valid": not errors, "source": path.name, "record_count": len(records), "records": records, "errors": errors}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    parser.add_argument("--output")
    args = parser.parse_args()
    try:
        report = validate_csv(args.csv_file)
    except (ValueError, OSError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    write_report(report, args.output)
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
