from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.base import get_db
from app.models.job import Job
from app.models.document import Document
from app.services.document_policy import document_scope, require_document
from app.models.user import User
from app.services.document_storage import download_available
from app.core.response import ok_response, fail_response
from app.core.security import get_current_user
from app.core.datetime_utils import utc_iso
from app.services.job_errors import public_job_error

router = APIRouter(
    prefix="/api/jobs",
    tags=["Jobs"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/{job_id}")
async def get_job_status(job_id: UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Job).join(Document, Job.document_id == Document.id).where(
            Job.id == job_id, document_scope(current_user.id)
        )
    )
    job = result.scalar_one_or_none()

    if not job:
        return fail_response(message="Job tidak ditemukan", status_code=404)

    document = await require_document(db, job.document_id, current_user.id)
    error_code, error_message = public_job_error(job.status, job.error)
    return ok_response(
        data={
            "id": str(job.id),
            "document_id": str(job.document_id),
            "feature": job.feature,
            "status": job.status,
            "progress": job.progress,
            "original_size": document.original_size,
            "output_size": document.output_size,
            "download_available": download_available(document),
            "expires_at": utc_iso(document.expires_at),
            "storage_notice": document.storage_notice,
            "error": error_message,
            "error_code": error_code,
            "started_at": utc_iso(job.started_at),
            "finished_at": utc_iso(job.finished_at),
            "created_at": utc_iso(job.created_at)
        },
        message="Status job berhasil didapatkan"
    )
