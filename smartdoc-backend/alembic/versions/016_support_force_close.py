"""Tambahkan penutupan administratif tanpa mengubah status historis."""
from alembic import op
import sqlalchemy as sa

revision = "016_support_force_close"
down_revision = "015_support_statuses"
branch_labels = None
depends_on = None


def replace_constraint(statuses):
    op.drop_constraint("ck_support_tickets_status", "support_tickets", type_="check")
    values = ",".join(f"'{value}'" for value in statuses)
    op.create_check_constraint("ck_support_tickets_status", "support_tickets", f"status IN ({values})")


def upgrade():
    replace_constraint(("todo", "in_progress", "in_review", "done", "force_closed"))


def downgrade():
    connection = op.get_bind()
    closed = connection.execute(sa.text("""
        SELECT EXISTS (SELECT 1 FROM support_tickets WHERE status = 'force_closed')
            OR EXISTS (SELECT 1 FROM support_status_events
                       WHERE before_status = 'force_closed' OR after_status = 'force_closed')
    """)).scalar_one()
    if closed:
        raise RuntimeError("Downgrade diblokir: masih terdapat riwayat penutupan paksa.")
    replace_constraint(("todo", "in_progress", "in_review", "done"))
