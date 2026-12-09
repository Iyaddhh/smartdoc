"""Build result archives in an engine worker and publish complete files only."""
import os
from pathlib import Path
import zipfile


def archive_pages(pages: list[str], output_path: str) -> bool:
    staging = output_path + ".partial"
    try:
        with zipfile.ZipFile(staging, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for page in pages:
                archive.write(page, Path(page).name)
        os.replace(staging, output_path)
        return True
    finally:
        Path(staging).unlink(missing_ok=True)
