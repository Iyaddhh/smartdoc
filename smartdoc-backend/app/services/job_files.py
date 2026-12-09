"""Remove explicitly registered operation files after their writers have stopped."""
from contextlib import asynccontextmanager
from pathlib import Path
import shutil

from app.core.config import settings
from app.core.logger import logger
from app.core.workers import run_sync
from app.core.office_workspace import office_profile_path


def cleanup_job_files(paths):
    root = Path(settings.STORAGE_PATH).resolve()
    owned = set(str(path) for path in paths if path)
    owned.update(path + ".office-work" for path in list(owned))
    for value in owned:
        path = Path(value)
        resolved = path.resolve()
        if not resolved.is_relative_to(root) or resolved == root or (path.is_dir() and resolved.parent == root):
            continue
        try:
            if path.is_symlink() or not path.is_dir():
                path.unlink(missing_ok=True)
            else:
                shutil.rmtree(path)
            if path.suffix.lower() == ".pdf":
                profile = office_profile_path(path)
                if profile.exists():
                    shutil.rmtree(profile)
        except (OSError, ValueError):
            logger.warning("Could not remove an operation's temporary files")


@asynccontextmanager
async def staged_job_files(db, paths):
    """Rollback metadata and remove only this request's new files on failure."""
    try:
        yield
    except BaseException:
        try:
            await db.rollback()
        finally:
            await run_sync(cleanup_job_files, paths)
        raise
