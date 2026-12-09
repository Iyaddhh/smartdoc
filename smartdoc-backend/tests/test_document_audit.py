import io
import uuid
import pytest
from pypdf import PdfWriter
from app.db.base import AsyncSessionLocal
from app.models.document import Document
from app.services.document_audit import record_document_activity
from history_fixtures import history_documents
from test_cookie_workspace import accounts, client, login, mutate


def synthetic_pdf(pages=1):
    buffer = io.BytesIO()
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    writer.write(buffer)
    return buffer.getvalue()


async def post(c, path, data):
    return await c.post(path, data=data, files={"file": ("synthetic.pdf", synthetic_pdf(2), "application/pdf")},
                        headers={"x-csrf-token": c.cookies.get("smartdoc_csrf")})


@pytest.mark.asyncio
async def test_activity_is_private_paginated_and_survives_file_delete(accounts):
    users, _ = accounts
    ids, _paths = await history_documents(users[0], count=3)
    doc = str(ids[0])
    async with await client() as c, await client() as outsider, await client() as guest:
        await login(c, users[0])
        await mutate(c, f"/api/documents/{doc}", {"custom_name": "private-new-name.pdf"}, method="PATCH")
        await mutate(c, f"/api/documents/{doc}", method="DELETE")
        path = f"/api/documents/{doc}/activity"
        response = await c.get(path)
        data = response.json()["data"]
        assert [row["action"] for row in data["items"]] == ["deleted", "renamed"]
        assert "private-" not in response.text
        assert all(set(row) == {"id", "document_id", "actor_id", "action", "outcome", "code", "created_at"} for row in data["items"])
        assert (await c.get(path + "?limit=1&page=2")).json()["data"]["items"] == data["items"][1:]
        assert (await guest.get(path)).status_code == 401
        for user in users[1:]:
            await login(outsider, user)
            assert (await outsider.get(path)).status_code == 404
        async with AsyncSessionLocal() as db:
            document = await db.get(Document, uuid.UUID(doc))
            record_document_activity(db, document, "renamed")
            await db.flush()
            await db.rollback()
        assert (await c.get(path)).json()["data"]["total"] == 2
        batch = [str(value) for value in ids[1:]]
        assert (await mutate(c, "/api/documents/batch-delete", {"ids": batch})).status_code == 200
        for deleted_id in batch:
            events = (await c.get(f"/api/documents/{deleted_id}/activity")).json()["data"]["items"]
            assert [event["action"] for event in events] == ["deleted"]


@pytest.mark.asyncio
async def test_processing_success_and_failure_audit(accounts):
    users, _ = accounts
    async with await client() as c:
        await login(c, users[0])
        processed = None
        for page, expected in [("1", "success"), ("99", "failed")]:
            response = await post(c, "/api/splitter/process", {"split_mode": "extract_range", "range_expression": page,
                                                              "save_to_workspace": "true"})
            assert response.status_code in (202, 422), response.text
            if response.status_code == 422:
                assert expected == "failed"  # Out-of-range pages may be rejected before a job exists.
                continue
            doc = response.json()["data"]["document_id"]
            processed = processed or doc
            rows = (await c.get(f"/api/documents/{doc}/activity")).json()["data"]["items"]
            actions = {row["action"] for row in rows}
            assert {"process_queued", "process_started", "process_finished"} <= actions
            assert "saved" not in actions
            finished = next(row for row in rows if row["action"] == "process_finished")
            assert finished["outcome"] == expected
            if expected == "failed":
                assert finished["code"] == "PROCESS_FAILED" and finished["actor_id"] is None
            else:
                detail = (await c.get(f"/api/documents/{doc}")).json()["data"]
                assert "is_saved" not in detail and detail["expires_at"] and detail["download_available"]
        assert processed
        async with AsyncSessionLocal() as db:
            document = await db.get(Document, uuid.UUID(processed))
            with pytest.raises(ValueError):
                record_document_activity(db, document, "renamed", code="password-secret")
