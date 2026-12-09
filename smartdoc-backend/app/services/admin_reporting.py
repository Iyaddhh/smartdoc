"""Whitelisted operational metadata. Never serialize document names or job errors."""
import importlib.util
import os
import re
import shutil
from pathlib import Path

from app.core.config import settings
from app.core.datetime_utils import utc_iso
from app.services.converter.office import _find_libreoffice_binary

FEATURES = ("converter", "compressor", "splitter", "merger", "watermark", "organizer", "page_numbers")
STATUSES = ("pending", "processing", "done", "failed")


def timestamp(value):
    return utc_iso(value)


def process_metadata(row):
    duration = (row.finished_at - row.started_at).total_seconds() if row.finished_at and row.started_at else None
    return {"id": str(row.id), "feature": row.feature if row.feature in FEATURES else "other",
            "status": row.status if row.status in STATUSES else "unknown", "progress": max(0, min(100, row.progress)),
            "created_at": timestamp(row.created_at), "duration_seconds": max(0, duration) if duration is not None else None,
            "error_code": "PROCESS_FAILED" if row.status == "failed" else None}


def audit_metadata(row):
    from app.services.security_audit import ACTIONS, CODES, snapshot
    match = re.fullmatch(r"account\.active=(True|False);quota_mb=([0-9]{1,6})", row.action)
    action = "account.updated" if match else row.action if row.action in ACTIONS else "admin.action"
    after = snapshot(row.after_state)
    if match:
        after = {"is_active": match[1] == "True", "storage_quota_mb": int(match[2])}
    return {"id": str(row.id), "actor_id": str(row.actor_id) if row.actor_id else None,
            "target_id": str(row.target_id) if row.target_id else None,
            "action": action, "is_active": after.get("is_active") if after else None,
            "storage_quota_mb": after.get("storage_quota_mb") if after else None,
            "outcome": row.outcome, "code": row.code if row.code in CODES else None,
            "request_id": str(row.request_id) if row.request_id else None,
            "before": snapshot(row.before_state), "after": after, "created_at": timestamp(row.created_at)}


def service_diagnostics():
    storage = {"available": False, "writable": False, "free_bytes": None, "total_bytes": None, "low_space": None}
    try:
        root = Path(settings.STORAGE_PATH)
        usage = shutil.disk_usage(root)
        storage = {"available": True, "writable": os.access(root, os.W_OK), "free_bytes": usage.free,
                   "total_bytes": usage.total, "low_space": usage.free < settings.MIN_FREE_DISK_MB * 1024 * 1024}
    except OSError:
        pass
    return {"backend": True, "database": True, "storage": storage,
            "engines": {"libreoffice": bool(_find_libreoffice_binary()),
                        "pdf_renderer": importlib.util.find_spec("pymupdf") is not None,
                        "ghostscript": bool(shutil.which("gs") or shutil.which("gswin64c") or shutil.which("gswin32c")),
                        "pngquant": bool(shutil.which("pngquant"))}}


def public_admin_settings():
    return {"limits": {"pdf_mb": settings.MAX_FILE_SIZE_PDF_MB, "office_mb": settings.MAX_FILE_SIZE_DOCUMENT_MB,
                       "pptx_mb": settings.MAX_FILE_SIZE_PPTX_MB,
                       "image_mb": settings.MAX_FILE_SIZE_IMAGE_MB, "batch_mb": settings.MAX_TOTAL_UPLOAD_MB,
                       "max_files": settings.MAX_UPLOAD_FILES, "max_pages": settings.MAX_PDF_PAGES,
                       "image_edge_px": settings.MAX_IMAGE_DIMENSION_PX, "timeout_seconds": settings.JOB_TIMEOUT_SECONDS,
                       "process_rate": settings.PROCESS_RATE_LIMIT,
                       "guest_pdf_mb": settings.GUEST_MAX_FILE_SIZE_PDF_MB, "guest_office_mb": settings.GUEST_MAX_FILE_SIZE_DOCUMENT_MB,
                       "guest_pptx_mb": settings.GUEST_MAX_FILE_SIZE_PPTX_MB, "guest_image_mb": settings.GUEST_MAX_FILE_SIZE_IMAGE_MB,
                       "guest_batch_mb": settings.GUEST_MAX_TOTAL_UPLOAD_MB, "history_quota_mb": settings.USER_HISTORY_QUOTA_MB},
            "privacy": {"admin_document_access": False, "guest_document_history": False, "raw_job_errors_exposed": False},
            "editable": False}
