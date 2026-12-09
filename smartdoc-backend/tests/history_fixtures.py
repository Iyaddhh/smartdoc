"""Synthetic processing-history documents with temporary result files on disposable storage."""
import uuid
from datetime import timedelta
from pathlib import Path

from app.core.config import settings
from app.core.datetime_utils import utc_now
from app.db.base import AsyncSessionLocal
from app.models.document import Document

DEFAULT_CONTENT = b"%PDF-1.4\n% synthetic history result\n"


async def history_documents(owner, count=2, feature="converter", names=None, content=None, suffix=".pdf"):
    directory = Path(settings.STORAGE_PATH) / "results"
    directory.mkdir(parents=True, exist_ok=True)
    ids, paths = [], []
    async with AsyncSessionLocal() as db:
        for index in range(count):
            path = directory / f"{uuid.uuid4()}{suffix}"
            path.write_bytes(DEFAULT_CONTENT if content is None else content)
            document = Document(id=uuid.uuid4(), user_id=owner.id, feature=feature,
                                custom_name=(names[index] if names else f"synthetic-{index}.pdf"),
                                original_file="", output_file=str(path), original_size=64, output_size=path.stat().st_size,
                                status="done", expires_at=utc_now() + timedelta(hours=1))
            db.add(document)
            ids.append(document.id)
            paths.append(path)
        await db.commit()
    return ids, paths
