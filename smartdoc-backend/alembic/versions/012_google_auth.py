"""Identitas Google opsional dan metadata attempt sekali pakai."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "012_google_auth"
down_revision = "011_document_audit"
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=True)
    op.add_column("users", sa.Column("google_sub", sa.String(255), nullable=True))
    op.create_unique_constraint("uq_users_google_sub", "users", ["google_sub"])
    op.create_table("google_oauth_attempts",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("state_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("binding_hash", sa.String(64), nullable=False),
        sa.Column("intent", sa.String(10), nullable=False),
        sa.Column("accept_terms", sa.Boolean(), nullable=False),
        sa.Column("remember_me", sa.Boolean(), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("session_id", UUID(as_uuid=True), sa.ForeignKey("auth_sessions.id"), nullable=True),
        sa.Column("token_version", sa.Integer(), nullable=True),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used_at", sa.DateTime(), nullable=True),
        sa.CheckConstraint("intent IN ('login', 'link')", name="ck_google_attempt_intent"))
    op.create_index("ix_google_oauth_attempts_expires_at", "google_oauth_attempts", ["expires_at"])


def downgrade():
    if op.get_bind().execute(sa.text("SELECT EXISTS(SELECT 1 FROM users WHERE hashed_password IS NULL)")).scalar():
        raise RuntimeError("Downgrade ditolak: masih ada akun tanpa password lokal.")
    op.drop_table("google_oauth_attempts")
    op.drop_constraint("uq_users_google_sub", "users", type_="unique")
    op.drop_column("users", "google_sub")
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=False)
