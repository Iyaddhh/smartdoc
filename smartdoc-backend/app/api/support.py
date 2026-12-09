"""Role-separated support endpoints; never log conversation bodies or SQL parameters."""
import uuid
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from starlette.exceptions import HTTPException as StarletteHTTPException
from slowapi.errors import RateLimitExceeded
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import require_admin, require_roles
from app.core.limiter import limiter
from app.core.logger import logger
from app.core.response import ok_response
from app.db.base import get_db
from app.models.user import User
from app.models.support import SupportStatus
from app.services import support


class SupportRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()
        async def safe_handler(request):
            try:
                return await handler(request)
            except RateLimitExceeded:
                retry = "3600" if request.method == "POST" and request.url.path == "/api/support" else "60"
                raise HTTPException(429, "Batas pengiriman bantuan tercapai. Coba kembali nanti.", headers={"Retry-After": retry}) from None
            except (StarletteHTTPException, RequestValidationError):
                raise
            except Exception:
                logger.error("Support request unavailable; request_id={}", getattr(request.state, "request_id", "unavailable"))
                raise HTTPException(503, "Layanan bantuan belum tersedia. Periksa tiket sebelum mencoba kembali.") from None
        return safe_handler


class MessageInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    body: str = Field(min_length=1, max_length=5000)
    nonce: uuid.UUID

    @field_validator("body", mode="before")
    @classmethod
    def trim_body(cls, value):
        return value.strip() if isinstance(value, str) else value


class TicketInput(MessageInput):
    title: str = Field(min_length=3, max_length=160)
    kind: Literal["issue", "question", "feedback"]

    @field_validator("title", mode="before")
    @classmethod
    def trim_title(cls, value):
        return value.strip() if isinstance(value, str) else value


class StatusInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: SupportStatus
    expected_version: int = Field(ge=1)


class DeleteInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_version: int = Field(ge=1)


class ReadInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sequence: int = Field(ge=0, le=200, strict=True)


require_user = require_roles(["user"])
router = APIRouter(prefix="/api/support", tags=["Support"], route_class=SupportRoute)
admin_router = APIRouter(prefix="/api/admin/support", tags=["Admin support"], route_class=SupportRoute)


def register_routes(target, dependency):
    @target.get("")
    async def tickets(page: int = Query(1, ge=1, le=100_000), search: str = Query("", max_length=160),
                      status: SupportStatus | Literal[""] = "",
                      kind: Literal["", "issue", "question", "feedback"] = "", unread: bool = False,
                      actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        return ok_response(data=await support.list_tickets(db, actor, page, search.strip(), status, kind, unread))

    @target.get("/unread")
    async def unread(actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        return ok_response(data={"count": await support.unread_count(db, actor)})

    @target.get("/{ticket_id}")
    async def detail(ticket_id: uuid.UUID, before: int | None = Query(None, ge=1, le=201),
                     actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        return ok_response(data=await support.detail(db, actor, ticket_id, before))

    async def reply(request: Request, ticket_id: uuid.UUID, body: MessageInput,
                    actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        return ok_response(data=await support.reply(db, actor, ticket_id, body), message="Balasan terkirim.")

    # SlowAPI keys registrations by module + function name. Distinguish the
    # factory's two endpoints while preserving the account-wide shared scope.
    reply.__name__ = "admin_support_reply" if target is admin_router else "user_support_reply"
    target.post("/{ticket_id}/messages")(limiter.shared_limit("20/minute", scope="support-replies")(reply))

    @target.patch("/{ticket_id}/status")
    async def status(ticket_id: uuid.UUID, body: StatusInput, actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        return ok_response(data=await support.set_status(db, actor, ticket_id, body), message="Status tiket diperbarui.")

    @target.post("/{ticket_id}/read")
    async def read(ticket_id: uuid.UUID, body: ReadInput, actor: User = Depends(dependency), db: AsyncSession = Depends(get_db)):
        ticket = await support.get_ticket(db, actor, ticket_id, lock=True)
        await support.mark_read(db, actor, ticket, body.sequence)
        await db.commit()
        return ok_response()


register_routes(router, require_user)
register_routes(admin_router, require_admin)


@admin_router.delete("/{ticket_id}")
async def delete_ticket(ticket_id: uuid.UUID, body: DeleteInput,
                        actor: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    await support.delete_ticket(db, actor, ticket_id, body.expected_version)
    return ok_response(message="Tiket dihapus permanen.")


@router.post("", status_code=201)
@limiter.limit("5/hour")
async def create(request: Request, body: TicketInput, actor: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    return ok_response(data=await support.create_ticket(db, actor, body), message="Tiket bantuan dibuat.", status_code=201)
