"""Private processing results are temporary; files expire after the configured TTL."""
from pathlib import Path
from fastapi import HTTPException
from sqlalchemy import select

from app.core.datetime_utils import utc_now
from app.core.storage import is_storage_file
from app.models.document import Document
from app.services.document_policy import require_document, DocumentAction


def file_paths(document):
    return {str(Path(path).resolve()) for path in [document.original_file, document.output_file, *(document.source_paths or [])]
            if path and is_storage_file(path)}


def download_available(document):
    return bool(document.status == "done" and document.output_file and is_storage_file(document.output_file)
                and Path(document.output_file).is_file()
                and (document.expires_at is None or document.expires_at > utc_now()))


async def locked_document(db, document_id, user_id, action=DocumentAction.READ):
    return await require_document(db, document_id, user_id, action, lock=True)


async def remove_files(db, document):
    if document.status in {"pending", "processing"}:
        raise HTTPException(409, "Tunggu proses selesai sebelum menghapus berkas.")
    try:
        for path in file_paths(document):
            Path(path).unlink(missing_ok=True)
    except OSError as error:
        await db.commit()
        raise HTTPException(409, "Sebagian berkas belum bisa dihapus. Coba lagi.") from error
    document.original_file = ""
    document.output_file = None
    document.source_paths = []
    document.expires_at = None
    document.storage_notice = "removed"


async def cleanup_expired_results(db):
    ids = (await db.execute(select(Document.id, Document.user_id).where(
        Document.expires_at <= utc_now(), Document.status.notin_(["pending", "processing"])))).all()
    for document_id, user_id in ids:
        if user_id is None:
            continue
        document = await locked_document(db, document_id, user_id)
        if document.expires_at and document.expires_at <= utc_now():
            await remove_files(db, document)
            document.storage_notice = "expired"
        await db.commit()
