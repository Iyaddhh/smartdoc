"""Administrative operations expose account/operational metadata, not private content."""
import uuid
import asyncio
from datetime import datetime, timedelta, timezone
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, func, or_, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import require_admin
from app.core.response import ok_response
from app.core.datetime_utils import utc_now
from app.db.base import get_db
from app.models.user import User
from app.models.document import Document
from app.models.job import Job
from app.models.auth_session import AuthSession
from app.models.admin_audit import AdminAudit
from app.services.admin_reporting import FEATURES, process_metadata, audit_metadata, service_diagnostics, public_admin_settings, timestamp
from app.services.auth_sessions import lock_account, revoke_account_sessions
from app.services.security_audit import record, ACTIONS

router = APIRouter(prefix="/api/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


class AccountState(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_active: bool


class AccountUpdate(AccountState):
    expected: AccountState


def audit(db, actor, target, action, request, before, after):
    record(db, request, action, actor_id=actor.id, target_id=target.id, before=before, after=after)


@router.get("/analytics")
async def analytics(days: Literal["7","30","90"] = "30", channel: Literal["all","workspace","guest"] = "all", db: AsyncSession = Depends(get_db)):
    from app.services.analytics_reporting import analytics_report
    return ok_response(data=await analytics_report(db,int(days),channel))


@router.get("/overview")
async def overview(db: AsyncSession = Depends(get_db)):
    since = utc_now() - timedelta(hours=24)
    users = (await db.execute(select(func.count()).select_from(User))).scalar_one()
    documents = (await db.execute(select(func.count()).select_from(Document))).scalar_one()
    active = (await db.execute(select(func.count()).select_from(Job).where(Job.status.in_(["pending", "processing"])))).scalar_one()
    new_users = (await db.execute(select(func.count()).select_from(User).where(User.created_at >= since))).scalar_one()
    counts = (await db.execute(select(Job.feature, Job.status, func.count().label("count")).where(Job.created_at >= since).group_by(Job.feature, Job.status))).all()
    tools = [{"feature": feature, "total": sum(row.count for row in counts if row.feature == feature),
              "done": sum(row.count for row in counts if row.feature == feature and row.status == "done"),
              "failed": sum(row.count for row in counts if row.feature == feature and row.status == "failed")} for feature in FEATURES]
    return ok_response(data={"users": users, "documents": documents,
                             "active_jobs": active, "new_users_24h": new_users, "jobs_24h": sum(tool["total"] for tool in tools),
                             "failed_24h": sum(tool["failed"] for tool in tools), "tools": tools, "checked_at": timestamp(utc_now()),
                             "scope": "workspace"})


@router.get("/jobs")
async def jobs(feature: str = Query("", pattern="^$|^(converter|compressor|splitter|merger|watermark|organizer|page_numbers)$"),
               status: str = Query("active", pattern="^$|^(active|pending|processing|done|failed)$"),
               period: Literal["24h", "7d", "all"] = "24h",
               page: int = Query(1, ge=1), db: AsyncSession = Depends(get_db)):
    conditions = []
    if feature:
        conditions.append(Job.feature == feature)
    if status == "active":
        conditions.append(Job.status.in_(["pending", "processing"]))
    elif status:
        conditions.append(Job.status == status)
    # Active work must remain visible even if it started before this history window.
    if status not in {"active", "pending", "processing"} and period != "all":
        conditions.append(Job.created_at >= utc_now() - timedelta(days=7 if period == "7d" else 1))
    total = (await db.execute(select(func.count()).select_from(Job).where(*conditions))).scalar_one()
    # Deliberately do not select Job.error or join private document records.
    query = select(Job.id, Job.feature, Job.status, Job.progress, Job.created_at, Job.started_at, Job.finished_at).where(*conditions)
    rows = (await db.execute(query.order_by(Job.created_at.desc(), Job.id).offset((page - 1) * 25).limit(25))).all()
    return ok_response(data={"items": [process_metadata(row) for row in rows], "total": total, "page": page, "page_size": 25})


@router.get("/health")
async def health(db: AsyncSession = Depends(get_db)):
    from sqlalchemy import text
    await db.execute(text("SELECT 1"))
    data = await asyncio.to_thread(service_diagnostics)
    return ok_response(data={**data, "checked_at": timestamp(utc_now())})


@router.get("/settings")
async def service_settings():
    return ok_response(data=public_admin_settings())


@router.get("/users")
async def users(search: str = Query("", max_length=255), group: Literal["", "inactive", "unverified"] = "",
                page: int = Query(1, ge=1), db: AsyncSession = Depends(get_db)):
    groups = {"inactive": User.is_active.is_(False), "unverified": User.email_verified.is_(False)}
    found = [or_(User.email.icontains(search, autoescape=True), User.display_name.icontains(search, autoescape=True))] if search else []
    counts = (await db.execute(select(func.count().label("all"), *(func.count().filter(rule).label(name) for name, rule in groups.items()))
                               .select_from(User).where(*found))).one()._asdict()
    # Select account metadata only, excluding password hashes and session tokens.
    query = select(User.id, User.email, User.display_name, User.role, User.is_active, User.email_verified, User.created_at).where(*found)
    if group:
        query = query.where(groups[group])
    rows = (await db.execute(query.order_by(User.created_at.desc(), User.id).offset((page-1)*10).limit(10))).all()
    return ok_response(data={"items": [{"id": str(row.id), "email": row.email, "display_name": row.display_name, "role": row.role,
                             "is_active": row.is_active, "email_verified": row.email_verified,
                             "created_at": timestamp(row.created_at)} for row in rows],
                             "total": counts[group or "all"], "counts": counts, "page": page, "page_size": 10})


@router.get("/users/{user_id}")
async def user_detail(user_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    # Select account metadata only, excluding password hashes and session tokens.
    row = (await db.execute(select(User.id, User.email, User.display_name, User.role, User.is_active,
                                  User.email_verified, User.created_at, User.onboarding_complete)
                            .where(User.id == user_id))).first()
    if not row:
        raise HTTPException(404, "Akun tidak ditemukan.")
    return ok_response(data={"id": str(row.id), "email": row.email, "display_name": row.display_name,
                             "role": row.role, "is_active": row.is_active, "email_verified": row.email_verified,
                             "created_at": timestamp(row.created_at), "onboarding_complete": row.onboarding_complete})


@router.patch("/users/{user_id}")
async def update_user(user_id: uuid.UUID, body: AccountUpdate, request: Request, actor: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    target = await lock_account(db, user_id)
    if not target:
        raise HTTPException(404, "Akun tidak ditemukan.")
    request.state.audit_target_id = target.id
    if target.is_active != body.expected.is_active:
        request.state.audit_code = "STALE_ACCOUNT"
        raise HTTPException(409, "Data akun sudah berubah. Muat ulang data akun dan tinjau perubahan sebelum menyimpan.")
    if target.role == "admin" and not body.is_active:
        request.state.audit_code = "ADMIN_PROTECTED"
        raise HTTPException(409, "Akun admin tidak dapat dinonaktifkan melalui panel ini.")
    before = {"is_active": target.is_active}
    if not body.is_active:
        await revoke_account_sessions(db, target)
    target.is_active = body.is_active
    audit(db, actor, target, "account.updated", request, before, {"is_active": target.is_active})
    await db.commit()
    return ok_response()


@router.post("/users/{user_id}/revoke-sessions")
async def revoke_sessions(user_id: uuid.UUID, request: Request, actor: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    target = await lock_account(db, user_id)
    if not target:
        raise HTTPException(404, "Akun tidak ditemukan.")
    request.state.audit_target_id = target.id
    count = (await db.execute(select(func.count()).select_from(AuthSession).where(
        AuthSession.user_id == target.id, AuthSession.revoked_at.is_(None), AuthSession.expires_at > utc_now()))).scalar_one()
    await revoke_account_sessions(db, target)
    audit(db, actor, target, "sessions.revoked", request, {"active_sessions": count}, {"active_sessions": 0})
    await db.commit()
    return ok_response()


@router.get("/audit")
async def audit_log(page: int = Query(1, ge=1), since: datetime | None = None, until: datetime | None = None,
                    actor_id: uuid.UUID | None = None, target_id: uuid.UUID | None = None,
                    action: str = Query("", max_length=30), outcome: Literal["", "success", "failure"] = "",
                    db: AsyncSession = Depends(get_db)):
    conditions = []
    if any(value and value.tzinfo is None for value in (since, until)) or (since and until and since > until):
        raise HTTPException(422, "Rentang waktu UTC tidak valid; gunakan waktu dengan zona.")
    if action and action not in ACTIONS:
        raise HTTPException(422, "Aksi audit tidak valid.")
    for value, expression in ((since, AdminAudit.created_at.__ge__), (until, AdminAudit.created_at.__le__)):
        if value:
            conditions.append(expression(value.astimezone(timezone.utc).replace(tzinfo=None)))
    for value, column in ((actor_id, AdminAudit.actor_id), (target_id, AdminAudit.target_id), (outcome, AdminAudit.outcome)):
        if value:
            conditions.append(column == value)
    if action == "account.updated":
        conditions.append((AdminAudit.action == action) | AdminAudit.action.like("account.active=%"))
    elif action:
        conditions.append(AdminAudit.action == action)
    total = (await db.execute(select(func.count()).select_from(AdminAudit).where(*conditions))).scalar_one()
    rows = (await db.execute(select(AdminAudit).where(*conditions).order_by(AdminAudit.created_at.desc(), AdminAudit.id).offset((page - 1) * 25).limit(25))).scalars().all()
    return ok_response(data={"items": [audit_metadata(row) for row in rows], "total": total, "page": page, "page_size": 25})
