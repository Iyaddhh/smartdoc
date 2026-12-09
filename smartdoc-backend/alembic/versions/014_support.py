"""Private support tickets, text messages, status history and per-account unread."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "014_support"
down_revision = "013_security_audit"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("support_tickets",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("number", sa.BigInteger(), sa.Identity(), nullable=False, unique=True),
        sa.Column("owner_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("title", sa.String(160), nullable=False), sa.Column("kind", sa.String(12), nullable=False),
        sa.Column("status", sa.String(20), nullable=False), sa.Column("create_nonce", UUID(as_uuid=True), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False), sa.Column("message_count", sa.Integer(), nullable=False),
        sa.Column("last_user_sequence", sa.Integer(), nullable=False), sa.Column("last_admin_sequence", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False), sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("owner_id", "create_nonce"),
        sa.CheckConstraint("kind IN ('issue','question','feedback')"),
        sa.CheckConstraint("status IN ('new','in_progress','waiting_user','done')"),
        sa.CheckConstraint("message_count BETWEEN 1 AND 200 AND version >= 1"))
    op.create_index("ix_support_owner_updated", "support_tickets", ["owner_id", "updated_at"])
    op.create_index("ix_support_status_updated", "support_tickets", ["status", "updated_at"])
    op.create_table("support_messages",
        sa.Column("ticket_id", UUID(as_uuid=True), sa.ForeignKey("support_tickets.id"), primary_key=True),
        sa.Column("sequence", sa.Integer(), primary_key=True),
        sa.Column("author_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("author_role", sa.String(10), nullable=False), sa.Column("body", sa.Text(), nullable=False),
        sa.Column("nonce", UUID(as_uuid=True), nullable=False), sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("ticket_id", "author_id", "nonce"), sa.CheckConstraint("author_role IN ('user','admin')"),
        sa.CheckConstraint("sequence BETWEEN 1 AND 200 AND char_length(body) BETWEEN 1 AND 5000"))
    op.create_table("support_reads",
        sa.Column("ticket_id", UUID(as_uuid=True), sa.ForeignKey("support_tickets.id"), primary_key=True),
        sa.Column("account_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("sequence", sa.Integer(), nullable=False), sa.CheckConstraint("sequence BETWEEN 0 AND 200"))
    op.create_table("support_status_events",
        sa.Column("ticket_id", UUID(as_uuid=True), sa.ForeignKey("support_tickets.id"), primary_key=True),
        sa.Column("version", sa.Integer(), primary_key=True),
        sa.Column("actor_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("actor_role", sa.String(10), nullable=False), sa.Column("before_status", sa.String(20)),
        sa.Column("after_status", sa.String(20), nullable=False), sa.Column("created_at", sa.DateTime(), nullable=False))


def downgrade():
    if op.get_bind().execute(sa.text("SELECT EXISTS(SELECT 1 FROM support_tickets)")).scalar():
        raise RuntimeError("Preserve/export support conversations before schema rollback.")
    for table in ("support_status_events", "support_reads", "support_messages", "support_tickets"):
        op.drop_table(table)
