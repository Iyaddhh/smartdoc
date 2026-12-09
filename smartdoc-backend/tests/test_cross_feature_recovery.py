"""Tahap 2: kontrak publik, timestamps dan kegagalan lifecycle yang terisolasi."""
import asyncio
from datetime import datetime, timedelta, timezone
import io
from pathlib import Path
import uuid
import importlib
import zipfile

import pytest
from PIL import Image
from pypdf import PdfWriter
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.datetime_utils import utc_iso
from app.core.response import ok_response
from app.core.office_workspace import office_profile_path
from app.db.base import AsyncSessionLocal
from app.models.document import Document
from app.models.job import Job
from app.models.user import User
from app.services.document_jobs import fail_job
from app.services.job_files import cleanup_job_files
from conftest import TEST_USER_ID


def pdf_bytes(pages=2):
    stream = io.BytesIO()
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=300, height=400)
    writer.write(stream)
    return stream.getvalue()


async def seed_job(directory, feature="converter"):
    directory.mkdir(parents=True, exist_ok=True)
    source = directory / f"{uuid.uuid4()}.pdf"
    source.write_bytes(pdf_bytes())
    result = Path(settings.STORAGE_PATH) / "results" / f"{uuid.uuid4()}.pdf"
    result.parent.mkdir(parents=True, exist_ok=True)
    document_id, job_id = uuid.uuid4(), uuid.uuid4()
    async with AsyncSessionLocal() as db:
        db.add(Document(id=document_id, user_id=uuid.UUID(TEST_USER_ID), feature=feature,
                        original_file=str(source), output_file=str(result), original_size=source.stat().st_size,
                        source_paths=[str(source)], status="pending"))
        db.add(Job(id=job_id, document_id=document_id, feature=feature, status="pending", progress=0))
        await db.commit()
    return document_id, job_id, source, result


def test_utc_serializer_preserves_instant_and_null():
    expected = "2026-11-09T03:30:00Z"
    assert utc_iso(datetime(2026, 11, 9, 3, 30)) == expected
    assert utc_iso(datetime(2026, 11, 9, 10, 30, tzinfo=timezone(timedelta(hours=7)))) == expected
    assert utc_iso(None) is None
    response = ok_response({"when": datetime(2026, 11, 9, 3, 30)})
    assert expected.encode() in response.body


@pytest.mark.asyncio
async def test_legacy_job_error_is_private_and_api_timestamps_have_utc(auth_client, tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    document_id, job_id, _, _ = await seed_job(tmp_path / "work")
    marker = "synthetic-secret-and-local-path"
    async with AsyncSessionLocal() as db:
        job = await db.get(Job, job_id)
        job.status, job.error = "failed", marker
        job.started_at = job.finished_at = datetime(2026, 11, 9, 3, 30)
        await db.commit()
    response = await auth_client.get(f"/api/jobs/{job_id}")
    assert marker not in response.text
    data = response.json()["data"]
    assert data["error_code"] == "PROCESS_FAILED" and data["error"]
    assert all(data[key].endswith("Z") for key in ("started_at", "finished_at", "created_at"))
    detail = (await auth_client.get(f"/api/documents/{document_id}")).json()["data"]
    assert detail["created_at"].endswith("Z")


@pytest.mark.asyncio
@pytest.mark.parametrize("error,code", [(RuntimeError("synthetic-private-path"), "PROCESS_FAILED"),
                                       (ValueError("synthetic-private-path"), "PROCESS_INVALID_INPUT"),
                                       (TimeoutError(), "PROCESS_TIMEOUT"),
                                       (asyncio.CancelledError(), "PROCESS_INTERRUPTED")])
async def test_failure_cleans_explicit_partial_directory_and_stores_safe_code(tmp_path, monkeypatch, error, code):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    document_id, job_id, source, result = await seed_job(tmp_path / "work")
    pages = Path(str(result) + "_pages")
    pages.mkdir()
    (pages / "page.png").write_bytes(b"partial")
    unrelated = tmp_path / "results" / "saved-source.pdf"
    unrelated.write_bytes(b"preserve")
    async with AsyncSessionLocal() as db:
        await fail_job(db, job_id, document_id, error, [str(pages)])
    async with AsyncSessionLocal() as db:
        job = await db.get(Job, job_id)
        assert job.status == "failed" and job.error == code
    assert not source.exists() and not pages.exists()
    assert unrelated.read_bytes() == b"preserve"


def test_cleanup_rejects_storage_root_shared_directory_and_outside_paths(tmp_path, monkeypatch):
    root = tmp_path / "storage"
    shared = root / "results"
    shared.mkdir(parents=True)
    owned = shared / "operation_pages"
    owned.mkdir()
    (owned / "page.png").write_bytes(b"partial")
    kept = shared / "saved.pdf"
    kept.write_bytes(b"saved")
    outside = tmp_path / "outside.txt"
    outside.write_bytes(b"outside")
    monkeypatch.setattr(settings, "STORAGE_PATH", str(root))
    cleanup_job_files([root, shared, outside, owned])
    assert kept.read_bytes() == b"saved" and outside.read_bytes() == b"outside"
    assert not owned.exists()


@pytest.mark.asyncio
@pytest.mark.parametrize("feature,options", [("splitter", {"split_mode": "extract_range"}),
                                            ("watermark", {"watermark_text": "SYNTHETIC"})])
@pytest.mark.parametrize("failure", ["write", "flush", "commit"])
async def test_staging_failures_leave_no_file_or_metadata(auth_client, tmp_path, monkeypatch, feature, options, failure):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    async with AsyncSessionLocal() as db:
        before = (await db.execute(select(func.count()).select_from(Document))).scalar_one()
    if failure == "write":
        import builtins
        original = builtins.open

        def broken_open(path, mode="r", *args, **kwargs):
            if mode == "wb" and Path(path).parent == tmp_path / "work":
                with original(path, mode) as stream:
                    stream.write(b"partial")
                raise OSError("synthetic staging failure")
            return original(path, mode, *args, **kwargs)

        monkeypatch.setattr(builtins, "open", broken_open)
    elif failure == "flush":
        from sqlalchemy.orm import Session
        original_flush = Session.flush

        def broken_flush(session, *args, **kwargs):
            if any(isinstance(item, Document) for item in session.new):
                raise RuntimeError("synthetic flush failure")
            return original_flush(session, *args, **kwargs)

        monkeypatch.setattr(Session, "flush", broken_flush)
    else:
        original = AsyncSession.commit

        async def broken(session, *args, **kwargs):
            if any(isinstance(item, Document) for item in [*session.new, *session.identity_map.values()]):
                raise RuntimeError("synthetic transaction failure")
            return await original(session, *args, **kwargs)

        monkeypatch.setattr(AsyncSession, failure, broken)
    with pytest.raises((RuntimeError, OSError)):
        await auth_client.post(f"/api/{feature}/process", data=options,
                               files={"file": ("synthetic.pdf", pdf_bytes(), "application/pdf")})
    assert not list((tmp_path / "work").glob("**/*"))
    async with AsyncSessionLocal() as db:
        after = (await db.execute(select(func.count()).select_from(Document))).scalar_one()
    assert before == after


@pytest.mark.asyncio
async def test_partial_converter_render_is_removed(auth_client, tmp_path, monkeypatch):
    import app.api.converter as converter
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))

    async def broken_render(_function, _source, directory, *_args):
        path = Path(directory)
        path.mkdir()
        (path / "page_001.png").write_bytes(b"partial")
        return []

    monkeypatch.setattr(converter, "run_engine", broken_render)
    response = await auth_client.post("/api/converter/process", data={"output_format": "png"},
                                      files={"file": ("synthetic.pdf", pdf_bytes(), "application/pdf")})
    assert response.status_code == 202
    job = (await auth_client.get(f"/api/jobs/{response.json()['data']['job_id']}")).json()["data"]
    assert job["status"] == "failed" and not job["download_available"]
    assert not list((tmp_path / "results").glob("**/*"))


@pytest.mark.asyncio
@pytest.mark.parametrize("count,title,expected", [(1, "Judul Pilihan", "Judul Pilihan.pdf"),
                                               (2, "Folder/Nama.pdf", "Folder_Nama.pdf")])
async def test_converter_title_contract(auth_client, tmp_path, monkeypatch, count, title, expected):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    stream = io.BytesIO()
    Image.new("RGB", (20, 20), "blue").save(stream, "PNG")
    response = await auth_client.post("/api/converter/process", data={"output_format": "pdf", "custom_title": title},
                                      files=[("files", (f"synthetic-{i}.png", stream.getvalue(), "image/png")) for i in range(count)])
    assert response.status_code == 202
    detail = (await auth_client.get(f"/api/documents/{response.json()['data']['document_id']}")).json()["data"]
    assert detail["status"] == "done" and detail["custom_name"] == expected


@pytest.mark.asyncio
async def test_history_counts_are_not_limited_by_page_and_are_owner_filtered(auth_client):
    before = (await auth_client.get("/api/documents", params={"limit": 1})).json()["data"]["feature_counts"]
    foreign = uuid.uuid4()
    async with AsyncSessionLocal() as db:
        db.add(User(id=foreign, username="foreign-counts", email=f"{foreign}@example.invalid", hashed_password="unused"))
        await db.flush()
        for owner, feature, count in [(uuid.UUID(TEST_USER_ID), "converter", 105), (uuid.UUID(TEST_USER_ID), "ocr", 1), (foreign, "converter", 3)]:
            for _ in range(count):
                db.add(Document(id=uuid.uuid4(), user_id=owner, feature=feature, original_file="", original_size=0, status="failed"))
        await db.commit()
    data = (await auth_client.get("/api/documents", params={"limit": 1})).json()["data"]
    assert len(data["items"]) == 1
    assert data["feature_counts"]["converter"] == before["converter"] + 105
    assert data["feature_counts"]["total"] == before["total"] + 105


@pytest.mark.asyncio
async def test_watermark_start_reports_password_boolean_without_password(auth_client):
    password = "synthetic-only-password"
    response = await auth_client.post("/api/watermark/process", data={"password": password},
                                      files={"file": ("synthetic.pdf", pdf_bytes(), "application/pdf")})
    assert response.status_code == 202 and response.json()["data"]["has_password"] is True
    assert password not in response.text


@pytest.mark.asyncio
@pytest.mark.parametrize("feature", ["converter", "compressor", "splitter", "merger", "watermark"])
async def test_active_job_cancellation_removes_intermediates_and_keeps_saved_source(tmp_path, monkeypatch, feature):
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    document_id, job_id, source, output = await seed_job(tmp_path / "work", feature)
    saved = tmp_path / "results" / "unrelated-saved.pdf"
    saved.write_bytes(b"preserve-saved-source")
    module = importlib.import_module(f"app.api.{feature}")

    async def interrupted_engine(*_args, **_kwargs):
        profile = office_profile_path(output)
        profile.mkdir(parents=True)
        (profile / "synthetic-profile").write_bytes(b"partial")
        output.write_bytes(b"partial-output")
        if feature == "converter":
            pages = Path(str(output) + "_pages")
            pages.mkdir()
            (pages / "page.png").write_bytes(b"partial-page")
        if feature == "splitter":
            Path(str(output) + "_temp.pdf").write_bytes(b"partial-extraction")
            directory = output.parent / f"temp_split_{output.stem}"
            directory.mkdir()
            (directory / "part.pdf").write_bytes(b"partial-split")
        if feature == "watermark":
            Path(str(source) + "_temp_wm.pdf").write_bytes(b"partial-office")
        if feature == "merger":
            for suffix in ("_converted.pdf", "_img.pdf"):
                Path(str(source) + suffix).write_bytes(b"partial-conversion")
        raise asyncio.CancelledError()

    monkeypatch.setattr(module, "run_engine", interrupted_engine)
    common = (str(job_id), str(document_id))
    arguments = {
        "converter": ([str(source)], str(output), ".pdf", "png"),
        "compressor": (str(source), str(output), ".jpg", 80, 120),
        "splitter": (str(source), False, "extract_range", "1", 1, "docx", str(output), "Synthetic"),
        "merger": ("sequence", [str(source)], "end", 1, str(output)),
        "watermark": (str(source), str(output), False, "SYNTHETIC", .25, 45, 44, "#64748b", None),
    }
    function = getattr(module, {"converter": "_run_convert_job", "compressor": "_run_compress_job",
                               "splitter": "_run_split_job", "merger": "_run_merge_job",
                               "watermark": "_run_watermark_job"}[feature])
    with pytest.raises(asyncio.CancelledError):
        await function(*common, *arguments[feature])
    async with AsyncSessionLocal() as db:
        job = await db.get(Job, job_id)
        assert job.status == "failed" and job.error == "PROCESS_INTERRUPTED"
    assert not list((tmp_path / "work").glob("**/*"))
    assert list((tmp_path / "results").iterdir()) == [saved]
    assert saved.read_bytes() == b"preserve-saved-source"
    assert not office_profile_path(output).exists()


@pytest.mark.asyncio
@pytest.mark.parametrize("fail_archive", [False, True])
async def test_converter_archive_uses_worker_and_cleans_partial_archive(auth_client, tmp_path, monkeypatch, fail_archive):
    from app.core.workers import run_sync
    import app.api.converter as converter
    monkeypatch.setattr(settings, "STORAGE_PATH", str(tmp_path))
    calls = []

    async def engine(function, *args):
        calls.append(function.__name__)
        if function.__name__ == "archive_pages" and fail_archive:
            Path(args[1] + ".partial").write_bytes(b"partial-archive")
            Path(args[1]).write_bytes(b"incomplete-archive")
            raise RuntimeError("synthetic archive failure")
        return await run_sync(function, *args)

    monkeypatch.setattr(converter, "run_engine", engine)
    response = await auth_client.post("/api/converter/process", data={"output_format": "png", "custom_title": "Judul ZIP.pdf"},
                                      files={"file": ("synthetic.pdf", pdf_bytes(), "application/pdf")})
    assert response.status_code == 202
    identifiers = response.json()["data"]
    job = (await auth_client.get(f"/api/jobs/{identifiers['job_id']}")).json()["data"]
    assert calls == ["pdf_to_images", "archive_pages"]
    if fail_archive:
        assert job["status"] == "failed" and not job["download_available"]
        assert not list((tmp_path / "results").glob("**/*"))
    else:
        assert job["status"] == "done"
        detail = (await auth_client.get(f"/api/documents/{identifiers['document_id']}")).json()["data"]
        assert detail["custom_name"] == "Judul ZIP.zip"
        content = (await auth_client.get(f"/api/documents/{identifiers['document_id']}/download")).content
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            assert len(archive.namelist()) == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("mode", ["success", "failure", "timeout"])
async def test_office_conversion_owns_and_cleans_runtime_workspace(tmp_path, monkeypatch, mode):
    import app.services.converter.office as office
    monkeypatch.setattr(office, "_find_libreoffice_binary", lambda: "synthetic-soffice")
    source = tmp_path / "synthetic.docx"
    source.write_bytes(b"synthetic source")
    output = tmp_path / "results" / "result.pdf"
    observed = []

    class Process:
        returncode = 1 if mode == "failure" else 0

        async def communicate(self):
            if mode == "timeout":
                self.returncode = None
                await asyncio.Event().wait()
            return b"", b"synthetic conversion error" if mode == "failure" else b""

        def kill(self):
            self.returncode = -1

        async def wait(self):
            return self.returncode

    async def subprocess(*command, **kwargs):
        directory = Path(command[command.index("--outdir") + 1])
        observed.append(directory)
        assert directory.is_relative_to(Path(str(output) + ".office-work"))
        (directory / "synthetic.pdf").write_bytes(pdf_bytes())
        return Process()

    monkeypatch.setattr(office.asyncio, "create_subprocess_exec", subprocess)
    result = await office.async_convert_office_to_pdf(str(source), str(output), timeout=.05)
    assert result == (mode == "success")
    assert observed and not Path(str(output) + ".office-work").exists()
    assert output.exists() == (mode == "success")
    assert not (output.parent / "synthetic.pdf").exists()
