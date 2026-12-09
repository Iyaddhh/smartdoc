"""Resolve private tool input from uploads or one owned, still-available result (FR-11 chaining)."""
import tempfile
import uuid
from pathlib import Path

from fastapi import Depends, File, Form, HTTPException, UploadFile, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import get_current_user
from app.core.workers import run_sync
from app.db.base import get_db
from app.models.user import User
from app.services.document_policy import DocumentAction, require_document
from app.services.document_storage import download_available


async def tool_inputs(
    request: Request,
    file: UploadFile | None = File(None),
    files: list[UploadFile] = File(default=[]),
    source_result_id: uuid.UUID | None = Form(None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    processing = request.url.path.endswith("/process")
    if processing:
        from app.services.job_admission import admit_job
        await admit_job(db, user.id)
    if file and files:
        raise HTTPException(422, "Pilih satu cara untuk mengirim berkas.")
    uploads = files or ([file] if file else [])
    if len(uploads) + (1 if source_result_id else 0) > settings.MAX_UPLOAD_FILES:
        raise HTTPException(400, "Jumlah berkas melebihi batas pemrosesan.")
    snapshot = None
    try:
        if source_result_id:
            action = DocumentAction.PROCESS if processing else DocumentAction.PREVIEW
            document = await require_document(db, source_result_id, user.id, action, lock=True)
            if not download_available(document):
                raise HTTPException(410, "Hasil sumber sudah tidak tersedia. Jalankan tools kembali atau unggah berkas.")
            path = Path(document.output_file)
            if path.suffix.lower() == ".zip":
                raise HTTPException(422, "Hasil ZIP tidak dapat diproses ulang. Unduh dan pilih berkas di dalamnya.")
            limit = settings.MAX_TOTAL_UPLOAD_MB * 1024 * 1024
            if request.url.path == "/api/compressor/process" and path.suffix.lower() == ".pptx":
                limit = settings.get_max_size_for_extension(".pptx")
            name = Path((document.custom_name or "hasil").replace("\\", "/")).stem + path.suffix.lower()
            snapshot = UploadFile(file=tempfile.SpooledTemporaryFile(max_size=1024 * 1024), filename=name, size=0)

            def copy_source():
                copied = 0
                with path.open("rb") as stream:
                    while chunk := stream.read(1024 * 1024):
                        copied += len(chunk)
                        if copied > limit:
                            raise HTTPException(413, "Ukuran berkas melebihi batas pemrosesan.")
                        snapshot.file.write(chunk)
                snapshot.file.seek(0)
                return copied

            try:
                snapshot.size = await run_sync(copy_source)
            except OSError:
                raise HTTPException(410, "Hasil sumber sudah tidak tersedia.") from None
        yield ([snapshot] if snapshot else []) + uploads
    finally:
        if snapshot is not None:
            await snapshot.close()


def single_tool_input(inputs: list[UploadFile]) -> UploadFile:
    if len(inputs) != 1:
        raise HTTPException(422, "Pilih tepat satu berkas.")
    return inputs[0]
