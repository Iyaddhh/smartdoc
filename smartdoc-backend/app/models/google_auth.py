"""Metadata sementara OAuth; tidak menyimpan code atau provider tokens."""
import uuid
from sqlalchemy import Column, String, Boolean, DateTime, Integer, ForeignKey, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from app.db.base import Base


class GoogleOAuthAttempt(Base):
    __tablename__ = "google_oauth_attempts"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    state_hash = Column(String(64), unique=True, nullable=False)
    binding_hash = Column(String(64), nullable=False)
    intent = Column(String(10), nullable=False)
    accept_terms = Column(Boolean, nullable=False)
    remember_me = Column(Boolean, nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    session_id = Column(UUID(as_uuid=True), ForeignKey("auth_sessions.id"), nullable=True)
    token_version = Column(Integer, nullable=True)
    expires_at = Column(DateTime, nullable=False, index=True)
    used_at = Column(DateTime, nullable=True)
    __table_args__ = (CheckConstraint("intent IN ('login', 'link')", name="ck_google_attempt_intent"),)
