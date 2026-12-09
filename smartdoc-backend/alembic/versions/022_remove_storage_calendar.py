"""Hapus kalender (agenda) dan penyimpanan dokumen permanen (FR-04/FR-05 dihapus).

Dokumen tersimpan diberi masa berlaku yang sudah lewat agar cleanup startup
menghapus berkas fisiknya; setelah itu kolom/tabel penyimpanan dan agenda dihapus.
Downgrade hanya membuat ulang struktur kosong; data yang terhapus tidak dipulihkan.

Revision ID: 022_remove_storage_calendar
Revises: 021_remove_ai_summary
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "022_remove_storage_calendar"
down_revision = "021_remove_ai_summary"
branch_labels = None
depends_on = None


def upgrade():
    # Saved results become expired temporary results; startup cleanup unlinks their files.
    op.execute(
        "UPDATE documents SET expires_at = timezone('utc', now()) - interval '1 second', storage_notice = NULL "
        "WHERE is_saved = true AND status NOT IN ('pending', 'processing')"
    )
    op.drop_table("workspace_items")
    op.drop_table("agenda_categories")
    op.drop_index("ix_documents_saved_owner", table_name="documents")
    for name in ("stored_size_bytes", "save_requested", "is_saved", "folder_id"):
        op.drop_column("documents", name)
    op.drop_table("folders")
    op.drop_column("users", "storage_quota_mb")


def downgrade():
    op.add_column("users", sa.Column("storage_quota_mb", sa.Integer(), nullable=False, server_default="500"))
    op.create_table(
        "folders",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_folders_user_id", "folders", ["user_id"])
    op.add_column("documents", sa.Column("folder_id", UUID(as_uuid=True), sa.ForeignKey("folders.id", ondelete="SET NULL")))
    op.add_column("documents", sa.Column("is_saved", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("documents", sa.Column("save_requested", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("documents", sa.Column("stored_size_bytes", sa.BigInteger(), nullable=False, server_default="0"))
    op.create_index("ix_documents_saved_owner", "documents", ["user_id", "is_saved"])
    op.create_table(
        "agenda_categories",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(50), nullable=False),
        sa.Column("color", sa.String(7), nullable=False),
    )
    op.create_index("ix_agenda_categories_user_id", "agenda_categories", ["user_id"])
    op.create_index("uq_agenda_category_owner_name", "agenda_categories", ["user_id", sa.text("lower(name)")], unique=True)
    op.create_table(
        "workspace_items",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("priority", sa.String(10), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True)),
        sa.Column("ends_at", sa.DateTime(timezone=True)),
        sa.Column("due_at", sa.DateTime(timezone=True)),
        sa.Column("document_ids", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("category_id", UUID(as_uuid=True), sa.ForeignKey("agenda_categories.id", ondelete="SET NULL",
                                                                   name="fk_workspace_item_category"), nullable=True),
        sa.CheckConstraint("kind IN ('task','event')", name="ck_workspace_kind"),
    )
    op.create_index("ix_workspace_items_user_id", "workspace_items", ["user_id"])
    op.create_index("ix_workspace_items_category_id", "workspace_items", ["category_id"])
