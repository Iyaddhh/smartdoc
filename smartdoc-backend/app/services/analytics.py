"""Anonymous transactional counters, no content or identity columns."""
from collections import Counter
from datetime import datetime,timezone
from sqlalchemy import event,inspect
from sqlalchemy.orm import Session
from sqlalchemy.dialects.postgresql import insert
from app.models.analytics import AnalyticsDaily
from app.models.job import Job
from app.models.user import User
from app.models.support import SupportTicket
from app.core.datetime_utils import utc_now
FEATURES=('converter','compressor','splitter','merger','watermark','organizer','page_numbers')
METRICS=('process_total','process_succeeded','process_failed','registrations','tickets_created','ticket_completed','ticket_force_closed')

def bucket(value):
    value=value or utc_now()
    return value.astimezone(timezone.utc).date() if value.tzinfo else value.date()

def increment(connection,day,metric,feature,channel,count=1):
    if metric not in METRICS or channel not in ('workspace','guest','account','support') or feature not in (*FEATURES,'other','all'):
        raise ValueError('Invalid analytics category')
    statement=insert(AnalyticsDaily).values(day=day,metric=metric,feature=feature,channel=channel,count=count)
    connection.execute(statement.on_conflict_do_update(index_elements=['day','metric','feature','channel'],set_={'count':AnalyticsDaily.count+statement.excluded.count}))

@event.listens_for(Session,'before_flush')
def aggregate_changes(session,flush_context,instances):
    counters=Counter()
    for row in list(session.new)+list(session.dirty):
        fresh=row in session.new
        if isinstance(row,Job):
            if row.created_at is None:row.created_at=utc_now()
            feature=row.feature if row.feature in FEATURES else 'other'
            day=bucket(row.created_at)
            if fresh:counters[(day,'process_total',feature,'workspace')]+=1
            if row.status in ('done','failed') and not row.analytics_finalized:
                claimed=fresh or session.connection().execute(Job.__table__.update().where(
                    Job.id==row.id,Job.analytics_finalized.is_(False)).values(analytics_finalized=True)).rowcount==1
                metric='process_succeeded' if row.status=='done' else 'process_failed'
                if claimed:counters[(day,metric,feature,'workspace')]+=1
                row.analytics_finalized=True
        elif isinstance(row,User) and fresh and (row.role or 'user')=='user':
            if row.created_at is None:row.created_at=utc_now()
            counters[(bucket(row.created_at),'registrations','all','account')]+=1
        elif isinstance(row,SupportTicket):
            if row.created_at is None:row.created_at=utc_now()
            if fresh:counters[(bucket(row.created_at),'tickets_created','all','support')]+=1
            if (fresh or inspect(row).attrs.status.history.has_changes()) and row.status in ('done','force_closed'):
                metric='ticket_completed' if row.status=='done' else 'ticket_force_closed'
                counters[(bucket(row.updated_at or utc_now()),metric,'all','support')]+=1
    if counters:
        connection=session.connection()
        for key,count in sorted(counters.items()):increment(connection,*key,count=count)

async def record_guest_attempt(feature,started,succeeded):
    from app.db.base import AsyncSessionLocal
    from app.core.logger import logger
    try:
        async with AsyncSessionLocal() as db:
            await db.run_sync(lambda sync:increment(sync.connection(),bucket(started),'process_total',feature,'guest'))
            metric='process_succeeded' if succeeded else 'process_failed'
            await db.run_sync(lambda sync:increment(sync.connection(),bucket(started),metric,feature,'guest'))
            await db.commit()
    except Exception:
        logger.warning('Anonymous guest analytics unavailable')
