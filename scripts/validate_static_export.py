#!/usr/bin/env python3
"""Check a static web export (default: out/) before it is packaged with Capacitor.

Checks for broken internal links, missing assets, oversized files and the files
Capacitor needs. Standard library only.

Exit codes: 0 = passed, 1 = problems found, 2 = nothing to check.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

LINK_ATTRS = {
    "a": ("href",), "area": ("href",), "link": ("href",), "script": ("src",),
    "img": ("src", "srcset"), "source": ("src", "srcset"), "video": ("src", "poster"),
    "audio": ("src",), "iframe": ("src",),
}
CSS_URL = re.compile(r"url\(\s*(['\"]?)([^'\")]+)\1\s*\)")
CONFIG_NAMES = ("capacitor.config.json", "capacitor.config.ts", "capacitor.config.js")


class Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.found: list[tuple[str, str]] = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if not value or name not in LINK_ATTRS.get(tag, ()):
                continue
            urls = [part.split()[0] for part in value.split(",") if part.strip()] if name == "srcset" else [value]
            kind = "link" if tag in ("a", "area") else "asset"
            self.found.extend((kind, url) for url in urls)


def resolve(url: str, source: Path, root: Path, base_path: str) -> Path | None:
    """The local path a URL points to, or None if it is external or not a file."""
    parts = urlsplit(url.strip())
    if parts.scheme or parts.netloc or not parts.path:
        return None
    path = unquote(parts.path)
    if not path.startswith("/"):
        return source.parent / path
    if base_path and (path == base_path or path.startswith(base_path + "/")):
        path = path[len(base_path):]
    return root / path.lstrip("/")


def exists(target: Path, root: Path) -> bool:
    target = target.resolve()
    if not target.is_relative_to(root.resolve()):
        return False
    if target.is_file() or (target / "index.html").is_file():
        return True
    # Next.js writes /about as about.html
    return target.parent.is_dir() and target.with_name(target.name + ".html").is_file()


def check_links(root: Path, base_path: str) -> list[str]:
    errors = set()

    def check(kind: str, url: str, source: Path) -> None:
        target = resolve(url, source, root, base_path)
        if target is not None and not exists(target, root):
            label = "broken link" if kind == "link" else "missing asset"
            errors.add(f"{label}: {url} (in {source.relative_to(root).as_posix()})")

    for page in root.rglob("*.html"):
        parser = Links()
        parser.feed(page.read_text(encoding="utf-8", errors="replace"))
        for kind, url in parser.found:
            check(kind, url, page)

    for sheet in root.rglob("*.css"):
        for _, url in CSS_URL.findall(sheet.read_text(encoding="utf-8", errors="replace")):
            if not url.startswith("#"):
                check("asset", url, sheet)

    for manifest in [*root.rglob("*.webmanifest"), *root.rglob("manifest.json")]:
        try:
            icons = json.loads(manifest.read_text(encoding="utf-8")).get("icons", [])
        except (ValueError, AttributeError):
            errors.add(f"invalid manifest: {manifest.relative_to(root).as_posix()}")
            continue
        for icon in icons:
            check("asset", icon.get("src", ""), manifest)

    return sorted(errors)


def check_sizes(root: Path, max_js_kb: int, max_css_kb: int, max_total_mb: float) -> list[str]:
    errors, total = [], 0
    limits = {".js": max_js_kb, ".css": max_css_kb}
    for file in sorted(root.rglob("*")):
        if not file.is_file():
            continue
        size = file.stat().st_size
        total += size
        limit = limits.get(file.suffix)
        if limit and size > limit * 1024:
            errors.append(f"oversized: {file.relative_to(root).as_posix()} is {size // 1024} KB (limit {limit} KB)")
    if total > max_total_mb * 1024 * 1024:
        errors.append(f"oversized: export is {total / 1048576:.1f} MB (limit {max_total_mb} MB)")
    return errors


def check_capacitor(root: Path, project: Path, required: bool) -> tuple[list[str], list[str]]:
    errors, warnings = [], []
    if not (root / "index.html").is_file():
        errors.append("missing required file: index.html")

    config = next((project / n for n in CONFIG_NAMES if (project / n).is_file()), None)
    if config is None:
        message = "no capacitor.config.* found, so `npx cap sync` has nothing to work with"
        (errors if required else warnings).append(message)
        return errors, warnings

    text = config.read_text(encoding="utf-8")
    match = re.search(r"""["']?webDir["']?\s*:\s*["']([^"']+)["']""", text)
    if not match:
        errors.append(f"{config.name} does not set webDir")
    elif (project / match.group(1)).resolve() != root.resolve():
        errors.append(f"{config.name} has webDir '{match.group(1)}', which is not the folder being checked")
    return errors, warnings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("out_dir", nargs="?", default="out", help="static export folder (default: out)")
    parser.add_argument("--project", default=".", help="folder holding capacitor.config.* (default: .)")
    parser.add_argument("--base-path", default="", help="Next.js basePath, for example /app")
    parser.add_argument("--max-js-kb", type=int, default=600)
    parser.add_argument("--max-css-kb", type=int, default=250)
    parser.add_argument("--max-total-mb", type=float, default=25)
    parser.add_argument("--require-capacitor", action="store_true", help="fail if there is no Capacitor config")
    parser.add_argument("--json", action="store_true", help="print the report as JSON")
    args = parser.parse_args(argv)

    root = Path(args.out_dir)
    if not root.is_dir():
        print(f"error: {root} does not exist. A static export is needed (output: 'export' in next.config).", file=sys.stderr)
        return 2

    errors, warnings = check_capacitor(root, Path(args.project), args.require_capacitor)
    errors += check_links(root, args.base_path.rstrip("/"))
    errors += check_sizes(root, args.max_js_kb, args.max_css_kb, args.max_total_mb)

    if args.json:
        print(json.dumps({"ok": not errors, "errors": errors, "warnings": warnings}, indent=2))
    else:
        for line in warnings:
            print(f"warning: {line}")
        for line in errors:
            print(f"error: {line}")
        print("FAILED: %d problem(s)" % len(errors) if errors else "PASSED")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
