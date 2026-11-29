"""Unit tests for the offline academic-data validators."""
from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from process_notes_metadata import validate_notes_csv
from validate_academic_data import validate_csv


class AcademicValidatorTests(unittest.TestCase):
    def write_csv(self, directory: str, name: str, headers: list[str], rows: list[list[str]]) -> Path:
        path = Path(directory) / name
        with path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.writer(handle)
            writer.writerow(headers)
            writer.writerows(rows)
        return path

    def test_academic_csv_accepts_valid_semester(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = self.write_csv(directory, "academic.csv", ["subject", "semester", "branch"], [["PPS", "1", "DS"]])
            report = validate_csv(path)
            self.assertTrue(report["valid"])
            self.assertEqual(report["record_count"], 1)

    def test_academic_csv_rejects_invalid_semester(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = self.write_csv(directory, "academic.csv", ["subject", "semester", "branch"], [["PPS", "9", "DS"]])
            report = validate_csv(path)
            self.assertFalse(report["valid"])
            self.assertIn("semester", report["errors"][0]["message"])

    def test_notes_csv_detects_duplicate_metadata(self) -> None:
        headers = ["title", "subject", "semester", "branch", "unit", "file_name"]
        row = ["Unit 1 Notes", "PPS", "1", "DS", "1", "pps-unit-1.pdf"]
        with tempfile.TemporaryDirectory() as directory:
            path = self.write_csv(directory, "notes.csv", headers, [row, row])
            report = validate_notes_csv(path)
            self.assertFalse(report["valid"])
            self.assertTrue(any("duplicate" in error["message"] for error in report["errors"]))


if __name__ == "__main__":
    unittest.main()
