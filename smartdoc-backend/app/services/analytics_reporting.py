from datetime import timedelta
from sqlalchemy import select,func,or_
from app.core.datetime_utils import utc_now,utc_iso
from app.models.analytics import AnalyticsDaily as Daily,AnalyticsCoverage
from app.models.user import User
from app.models.job import Job
from app.models.support import SupportTicket
from app.services.analytics import METRICS,FEATURES

async def analytics_report(db,days,channel):
    today=utc_now().date();first=today-timedelta(days=days-1)
    conditions=[Daily.day>=first,Daily.day<=today]
    if channel!='all':conditions.append(or_(Daily.channel==channel,Daily.channel.in_(('account','support'))))
    rows=(await db.execute(select(Daily).where(*conditions))).scalars().all()
    totals={metric:0 for metric in METRICS}
    series={first+timedelta(days=i):{'date':(first+timedelta(days=i)).isoformat(),**{metric:0 for metric in METRICS}} for i in range(days)}
    tools={feature:{'feature':feature,'total':0,'done':0,'failed':0} for feature in (*FEATURES,'other')}
    for row in rows:
        if row.metric not in totals:continue
        totals[row.metric]+=row.count;series[row.day][row.metric]+=row.count
        key={'process_total':'total','process_succeeded':'done','process_failed':'failed'}.get(row.metric)
        if key and row.feature in tools:tools[row.feature][key]+=row.count
    users=await db.scalar(select(func.count()).select_from(User))
    active=await db.scalar(select(func.count()).select_from(Job).where(Job.status.in_(('pending','processing'))))
    tickets={status:0 for status in ('todo','in_progress','in_review','done','force_closed')}
    for status,count in (await db.execute(select(SupportTicket.status,func.count()).group_by(SupportTicket.status))).all():
        if status in tickets:tickets[status]=count
    coverage=await db.get(AnalyticsCoverage,1)
    return {'period':{'from':first.isoformat(),'to':today.isoformat(),'days':days,'timezone':'UTC'},'channel':channel,
            'totals':totals,'series':list(series.values()),'tools':[row for key,row in tools.items() if key!='other' or row['total']],
            'current':{'users':users,'active_jobs':active,'tickets':tickets},
            'coverage':{'guest_since':utc_iso(coverage.started_at) if coverage else None,'guest_best_effort':True,'workspace_backfill':'existing_records_only'},'checked_at':utc_iso(utc_now())}
