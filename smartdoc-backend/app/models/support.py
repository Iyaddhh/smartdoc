"""Private support conversations with administrative closure and per-viewer read cursors."""
import uuid
from typing import Literal
from sqlalchemy import Column, String, Text, Integer, BigInteger, Identity, DateTime, ForeignKey, UniqueConstraint, CheckConstraint, Index
from sqlalchemy.dialects.postgresql import UUID
from app.db.base import Base
from app.core.datetime_utils import utc_now

SupportStatus = Literal["todo", "in_progress", "in_review", "done", "force_closed"]


class SupportTicket(Base):
    __tablename__ = "support_tickets"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    number = Column(BigInteger, Identity(), nullable=False, unique=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title = Column(String(160), nullable=False)
    kind = Column(String(12), nullable=False)
    status = Column(String(20), nullable=False, default="todo")
    create_nonce = Column(UUID(as_uuid=True), nullable=False)
    version = Column(Integer, nullable=False, default=1)
    message_count = Column(Integer, nullable=False, default=1)
    last_user_sequence = Column(Integer, nullable=False, default=1)
    last_admin_sequence = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=utc_now)
    updated_at = Column(DateTime, nullable=False, default=utc_now)
    __table_args__ = (
        UniqueConstraint("owner_id", "create_nonce"),
        CheckConstraint("kind IN ('issue','question','feedback')"),
        CheckConstraint("status IN ('todo','in_progress','in_review','done','force_closed')", name="ck_support_tickets_status"),
        CheckConstraint("message_count BETWEEN 1 AND 200 AND version >= 1"),
        Index("ix_support_owner_updated", "owner_id", "updated_at"),
        Index("ix_support_status_updated", "status", "updated_at"),
    )


class SupportMessage(Base):
    __tablename__ = "support_messages"
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("support_tickets.id"), primary_key=True)
    sequence = Column(Integer, primary_key=True)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    author_role = Column(String(10), nullable=False)
    body = Column(Text, nullable=False)
    nonce = Column(UUID(as_uuid=True), nullable=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)
    __table_args__ = (UniqueConstraint("ticket_id", "author_id", "nonce"),
                      CheckConstraint("author_role IN ('user','admin')"),
                      CheckConstraint("sequence BETWEEN 1 AND 200 AND char_length(body) BETWEEN 1 AND 5000"))


class SupportRead(Base):
    __tablename__ = "support_reads"
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("support_tickets.id"), primary_key=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), primary_key=True)
    sequence = Column(Integer, nullable=False)
    __table_args__ = (CheckConstraint("sequence BETWEEN 0 AND 200"),)


class SupportStatusEvent(Base):
    __tablename__ = "support_status_events"
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("support_tickets.id"), primary_key=True)
    version = Column(Integer, primary_key=True)
    actor_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    actor_role = Column(String(10), nullable=False)
    before_status = Column(String(20), nullable=True)
    after_status = Column(String(20), nullable=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)
