"""Tools halaman PDF privat dengan lifecycle job workspace bersama."""
import asyncio
import tempfile
import uuid
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException, Request, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.tool_sources import single_tool_input, tool_inputs
from app.core.concurrency import job_semaphore, preview_capacity
from app.core.config import settings
from app.core.limiter import limiter
from app.core.response import ok_response
from app.core.security import get_current_user
from app.core.validators import validate_and_read_upload, validate_file_extension, validate_pdf_pages
from app.core.workers import run_engine
from app.db.base import AsyncSessionLocal, get_db
from app.models.document import Document
from app.models.job import Job
from app.models.user import User
from app.services.document_audit import record_document_activity
from app.services.document_jobs import complete_job, fail_job, start_job
from app.services.guest_pdf_pages import number_pdf, organize_pdf, parse_page_layout
from app.services.job_files import staged_job_files
from app.services.pdf_rendering import render_thumbnail

router = APIRouter(tags=["PDF pages"], dependencies=[Depends(get_current_user)])
NumberPosition = Literal["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"]


def preview_pdf(path: str):
    count = validate_pdf_pages(path)
    return count, [render_thumbnail(path, index, 60, "JPEG") for index in range(count)]


@router.post("/api/organizer/info", dependencies=[Depends(preview_capacity)])
@router.post("/api/page_numbers/info", dependencies=[Depends(preview_capacity)])
@limiter.shared_limit(settings.PREVIEW_RATE_LIMIT, scope="document-preview", override_defaults=False)
async def pdf_info(request: Request, inputs: list[UploadFile] = Depends(tool_inputs)):
    file = single_tool_input(inputs)
    validate_file_extension(file.filename or "", {".pdf"})
    content = await validate_and_read_upload(file, ".pdf")
    root = Path(settings.STORAGE_PATH) / "temp"
    root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="pdf-pages-", dir=root) as directory:
        path = Path(directory) / "source.pdf"
        path.write_bytes(content)
        count, thumbnails = await run_engine(preview_pdf, str(path))
    return ok_response(data={"filename": file.filename, "format": "PDF", "total_pages": count,
                             "file_size": len(content), "thumbnails": thumbnails})


async def run_pdf_job(job_id: str, document_id: str, source: str, target: str, feature: str,
                      page_order: str, page_rotations: str, number_start: int, number_position: str):
    async with job_semaphore:
        async with AsyncSessionLocal() as db:
            try:
                await start_job(db, job_id, document_id)
                if feature == "organizer":
                    work = run_engine(organize_pdf, source, target, page_order, page_rotations)
                else:
                    work = run_engine(number_pdf, source, target, number_start, number_position)
                success = await asyncio.wait_for(work, timeout=settings.JOB_TIMEOUT_SECONDS)
                if not success:
                    raise RuntimeError("Pengolahan halaman PDF tidak menghasilkan berkas.")
                await complete_job(db, job_id, document_id, target)
            except BaseException as error:
                await fail_job(db, job_id, document_id, error, [source, target])
                if not isinstance(error, Exception):
                    raise


@router.post("/api/organizer/process", status_code=202)
@router.post("/api/page_numbers/process", status_code=202)
@limiter.shared_limit(settings.PROCESS_RATE_LIMIT, scope="document-process", override_defaults=False)
async def process_pdf(
    request: Request, background_tasks: BackgroundTasks,
    inputs: list[UploadFile] = Depends(tool_inputs),
    page_order: str = Form("[]", max_length=10000),
    page_rotations: str = Form("[]", max_length=10000),
    number_start: int = Form(1, ge=1, le=999999),
    number_position: NumberPosition = Form("bottom-center"),
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    feature = request.url.path.split("/")[2]
    file = single_tool_input(inputs)
    validate_file_extension(file.filename or "", {".pdf"})
    content = await validate_and_read_upload(file, ".pdf")
    ident = uuid.uuid4()
    work_dir, result_dir = (Path(settings.STORAGE_PATH) / name for name in ("work", "results"))
    work_dir.mkdir(parents=True, exist_ok=True)
    result_dir.mkdir(parents=True, exist_ok=True)
    source = work_dir / f"{ident}.pdf"
    target = result_dir / f"{ident}_{feature}.pdf"
    async with staged_job_files(db, [source, target]):
        source.write_bytes(content)
        if feature == "organizer":
            count = await run_engine(validate_pdf_pages, str(source))
            try:
                parse_page_layout(page_order, page_rotations, count)
            except ValueError as error:
                raise HTTPException(422, str(error)) from None
        suffix = "halaman-diatur" if feature == "organizer" else "nomor-halaman"
        document = Document(id=uuid.uuid4(), user_id=user.id, feature=feature,
                            original_file=str(source), source_paths=[str(source)], output_file=str(target),
                            original_size=len(content), custom_name=f"{Path(file.filename).stem[:220]}_{suffix}.pdf",
                            status="pending")
        db.add(document)
        job = Job(id=uuid.uuid4(), document_id=document.id, feature=feature, status="pending", progress=0)
        db.add(job)
        record_document_activity(db, document, "process_queued")
        await db.commit()
    background_tasks.add_task(run_pdf_job, str(job.id), str(document.id), str(source), str(target), feature,
                              page_order, page_rotations, number_start, number_position)
    return ok_response(data={"job_id": str(job.id), "document_id": str(document.id)}, status_code=202,
                       message="Pengolahan halaman PDF dijadwalkan.")
