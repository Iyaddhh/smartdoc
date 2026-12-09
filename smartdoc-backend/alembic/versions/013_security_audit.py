"""Extend legacy administration events without fabricating historical snapshots."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "013_security_audit"
down_revision = "012_google_auth"
branch_labels = None
depends_on = None


def upgrade():
    for name in ("actor_id", "target_id"):
        op.alter_column("admin_audit", name, existing_type=UUID(as_uuid=True), nullable=True)
    op.add_column("admin_audit", sa.Column("outcome", sa.String(10), nullable=False, server_default="success"))
    op.add_column("admin_audit", sa.Column("code", sa.String(30), nullable=True))
    op.add_column("admin_audit", sa.Column("request_id", UUID(as_uuid=True), nullable=True))
    for name in ("before_state", "after_state"):
        op.add_column("admin_audit", sa.Column(name, JSONB, nullable=True))
    for suffix, columns in (("time", ["created_at"]), ("actor_time", ["actor_id", "created_at"]),
                            ("target_time", ["target_id", "created_at"]), ("action_outcome_time", ["action", "outcome", "created_at"])):
        op.create_index("ix_admin_audit_" + suffix, "admin_audit", columns)


def downgrade():
    # Removing anonymous/structured events would lose security history. Require an explicit export/decision.
    raise RuntimeError("Security audit downgrade requires preserving/exporting event history first.")
