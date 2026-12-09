"""Sesuaikan empat status bantuan tanpa menghapus tiket atau percakapan."""
from alembic import op
import sqlalchemy as sa

revision = "015_support_statuses"
down_revision = "014_support"
branch_labels = None
depends_on = None


def replace_statuses(mapping, statuses):
    connection = op.get_bind()
    constraints = sa.inspect(connection).get_check_constraints("support_tickets")
    for constraint in constraints:
        if "status" in constraint["sqltext"]:
            op.drop_constraint(constraint["name"], "support_tickets", type_="check")
    for table, columns in (("support_tickets", ("status",)),
                           ("support_status_events", ("before_status", "after_status"))):
        for column in columns:
            for previous, updated in mapping:
                connection.execute(sa.text(f"UPDATE {table} SET {column} = :updated WHERE {column} = :previous"),
                                   {"previous": previous, "updated": updated})
    values = ",".join(f"'{value}'" for value in statuses)
    op.create_check_constraint("ck_support_tickets_status", "support_tickets", f"status IN ({values})")


def upgrade():
    replace_statuses((("new", "todo"), ("waiting_user", "in_review")),
                     ("todo", "in_progress", "in_review", "done"))


def downgrade():
    replace_statuses((("todo", "new"), ("in_review", "waiting_user")),
                     ("new", "in_progress", "waiting_user", "done"))
