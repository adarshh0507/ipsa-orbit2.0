"""Shared validation helpers for IPSA ORBIT's offline academic-data tools."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def write_report(report: dict[str, Any], output: str | None) -> None:
    """Write a UTF-8 JSON report to a file or stdout."""
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    if output:
        destination = Path(output)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(rendered + "\n", encoding="utf-8")
    else:
        print(rendered)
