"""Periksa versi environment terhadap manifest tanpa membaca konfigurasi/secret aplikasi."""
import argparse
import importlib.metadata as metadata
import json
from pathlib import Path

from packaging.requirements import Requirement


def inspect_manifest(path: Path):
    checked, mismatches = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        if line.startswith("-r "):
            included, failures = inspect_manifest(path.parent / line[3:].strip())
            checked.extend(included)
            mismatches.extend(failures)
            continue
        requirement = Requirement(line)
        if requirement.marker and not requirement.marker.evaluate():
            continue
        try:
            installed = metadata.version(requirement.name)
        except metadata.PackageNotFoundError:
            installed = None
        record = {"package": requirement.name, "required": str(requirement.specifier), "installed": installed}
        checked.append(record)
        if installed is None or installed not in requirement.specifier:
            mismatches.append(record)
    return checked, mismatches


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--include-dev", action="store_true")
    arguments = parser.parse_args()
    root = Path(__file__).resolve().parent
    manifest = root / ("requirements-dev.txt" if arguments.include_dev else "requirements.txt")
    checked, mismatches = inspect_manifest(manifest)
    print(json.dumps({"manifest": manifest.name, "checked": len(checked), "mismatches": mismatches}, indent=2))
    return 1 if mismatches else 0


if __name__ == "__main__":
    raise SystemExit(main())
