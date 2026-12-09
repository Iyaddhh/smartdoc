import uuid
from sqlalchemy import Column, String, DateTime, ForeignKey, CheckConstraint, Index, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.db.base import Base
from app.core.datetime_utils import utc_now


class ToolPreset(Base):
    """Per-account tool settings (FR-11). Never stores passwords or document content."""
    __tablename__ = "tool_presets"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tool = Column(String(30), nullable=False)
    name = Column(String(50), nullable=False)
    settings = Column(JSONB, nullable=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)
    __table_args__ = (
        CheckConstraint("tool IN ('watermark')", name="ck_tool_presets_tool"),
        Index("uq_tool_presets_owner_tool_name", user_id, tool, func.lower(name), unique=True),
    )
