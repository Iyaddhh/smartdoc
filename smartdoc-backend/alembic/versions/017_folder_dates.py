"""Catat tanggal folder baru tanpa mengarang tanggal historis."""
from alembic import op
import sqlalchemy as sa

revision = "017_folder_dates"
down_revision = "016_support_force_close"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("folders", sa.Column("created_at", sa.DateTime(), nullable=True))
    op.add_column("folders", sa.Column("updated_at", sa.DateTime(), nullable=True))


def downgrade():
    op.drop_column("folders", "updated_at")
    op.drop_column("folders", "created_at")
