"""Tetapkan zona waktu akun tanpa menggeser timestamp dokumen atau agenda."""
from alembic import op

revision = "019_fixed_timezone"
down_revision = "018_analytics"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("UPDATE users SET timezone = 'Asia/Jakarta' WHERE timezone <> 'Asia/Jakarta'")
    op.create_check_constraint("ck_users_timezone", "users", "timezone = 'Asia/Jakarta'")


def downgrade():
    op.drop_constraint("ck_users_timezone", "users", type_="check")
