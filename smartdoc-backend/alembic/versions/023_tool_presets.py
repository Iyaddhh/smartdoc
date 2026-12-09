"""Preset tools per akun (FR-11); hanya pengaturan, tanpa kata sandi atau isi dokumen.

Revision ID: 023_tool_presets
Revises: 022_remove_storage_calendar
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "023_tool_presets"
down_revision = "022_remove_storage_calendar"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "tool_presets",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tool", sa.String(30), nullable=False),
        sa.Column("name", sa.String(50), nullable=False),
        sa.Column("settings", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("tool IN ('watermark')", name="ck_tool_presets_tool"),
    )
    op.create_index("ix_tool_presets_user_id", "tool_presets", ["user_id"])
    op.create_index("uq_tool_presets_owner_tool_name", "tool_presets", ["user_id", "tool", sa.text("lower(name)")], unique=True)


def downgrade():
    op.drop_table("tool_presets")
