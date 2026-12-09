"""Short, deterministic LibreOffice profiles owned by a server-generated output."""
import hashlib
from pathlib import Path
import tempfile


def office_profile_path(output_path: str | Path) -> Path:
    base = Path(tempfile.gettempdir()).resolve()
    root = base / "smartdoc-lo"
    key = hashlib.sha256(str(Path(output_path).resolve()).encode("utf-8")).hexdigest()[:24]
    profile = root / key
    if root.is_symlink() or profile.is_symlink() or not profile.resolve().is_relative_to(base):
        raise ValueError("Workspace profil Office tidak valid.")
    return profile
