"""Anonymous aggregate counters survive permanent history deletion."""
from alembic import op
import sqlalchemy as sa
revision='018_analytics'
down_revision='017_folder_dates'
branch_labels=None
depends_on=None

def upgrade():
    op.create_table('analytics_daily',sa.Column('day',sa.Date(),primary_key=True),sa.Column('metric',sa.String(32),primary_key=True),sa.Column('feature',sa.String(20),primary_key=True),sa.Column('channel',sa.String(12),primary_key=True),sa.Column('count',sa.BigInteger(),nullable=False),sa.CheckConstraint('count >= 0'))
    op.create_table('analytics_coverage',sa.Column('id',sa.Integer(),primary_key=True),sa.Column('started_at',sa.DateTime(),nullable=False),sa.CheckConstraint('id = 1'))
    op.add_column('jobs',sa.Column('analytics_finalized',sa.Boolean(),nullable=False,server_default=sa.false()))
    op.execute("INSERT INTO analytics_coverage VALUES (1,now() AT TIME ZONE 'UTC')")
    feature="CASE WHEN feature IN ('converter','compressor','splitter','merger','watermark','organizer','page_numbers') THEN feature ELSE 'other' END"
    op.execute(f"INSERT INTO analytics_daily SELECT created_at::date,'process_total',{feature},'workspace',count(*) FROM jobs GROUP BY 1,3")
    for status,metric in [('done','process_succeeded'),('failed','process_failed')]:
        op.execute(f"INSERT INTO analytics_daily SELECT created_at::date,'{metric}',{feature},'workspace',count(*) FROM jobs WHERE status='{status}' GROUP BY 1,3")
    op.execute("UPDATE jobs SET analytics_finalized=true WHERE status IN ('done','failed')")
    op.execute("INSERT INTO analytics_daily SELECT created_at::date,'registrations','all','account',count(*) FROM users WHERE role='user' GROUP BY 1")
    op.execute("INSERT INTO analytics_daily SELECT created_at::date,'tickets_created','all','support',count(*) FROM support_tickets GROUP BY 1")
    for status,metric in [('done','ticket_completed'),('force_closed','ticket_force_closed')]:
        op.execute(f"INSERT INTO analytics_daily SELECT created_at::date,'{metric}','all','support',count(*) FROM support_status_events WHERE after_status='{status}' GROUP BY 1")

def downgrade():
    op.drop_column('jobs','analytics_finalized')
    op.drop_table('analytics_coverage')
    op.drop_table('analytics_daily')
