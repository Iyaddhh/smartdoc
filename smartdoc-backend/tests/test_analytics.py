import asyncio
import uuid
from datetime import timedelta
from sqlalchemy import select,func
import pytest
from app.db.base import AsyncSessionLocal
from app.core.datetime_utils import utc_now
from app.models.job import Job
from app.models.analytics import AnalyticsDaily
from app.services.analytics import increment,record_guest_attempt
from test_cookie_workspace import accounts,client,login,mutate
from history_fixtures import history_documents
from app.models.document import Document
from test_support import create,transition

async def total(metric,feature='converter',channel='workspace'):
    async with AsyncSessionLocal() as db:
        return await db.scalar(select(func.coalesce(func.sum(AnalyticsDaily.count),0)).where(AnalyticsDaily.metric==metric,AnalyticsDaily.feature==feature,AnalyticsDaily.channel==channel))

@pytest.mark.asyncio
async def test_analytics_survives_document_and_ticket_hard_delete(accounts):
    (owner,_,admin),_=accounts
    ids,_=await history_documents(owner)
    before=await total('process_total');before_done=await total('process_succeeded')
    async with AsyncSessionLocal() as db:
        doc_id=ids[0];job=Job(id=uuid.uuid4(),document_id=doc_id,feature='converter',status='pending');db.add(job);await db.commit();job_id=job.id
        job.status='done';await db.commit();job.progress=100;await db.commit()
    assert await total('process_total')==before+1
    assert await total('process_succeeded')==before_done+1
    async with await client() as user,await client() as operator,await client() as guest:
        await login(user,owner);await login(operator,admin)
        assert (await guest.get('/api/admin/analytics')).status_code==401
        assert (await user.get('/api/admin/analytics')).status_code==403
        first=(await operator.get('/api/admin/analytics?days=7&channel=workspace')).json()['data']
        assert (await mutate(user,f'/api/documents/{doc_id}/permanent',method='DELETE')).status_code==200
        after=(await operator.get('/api/admin/analytics?days=7&channel=workspace')).json()['data']
        assert after['totals']==first['totals']
        assert 'stored_documents' not in after['current'] and 'storage_bytes' not in after['current']
        ticket=await create(user);path='/api/admin/support/'+ticket['id']
        await transition(operator,path,'force_closed')
        version=(await operator.get(path)).json()['data']['ticket']['version']
        snapshot=(await operator.get('/api/admin/analytics')).json()['data']['totals']
        assert (await mutate(operator,path,{'expected_version':version},method='DELETE')).status_code==200
        assert (await operator.get('/api/admin/analytics')).json()['data']['totals']==snapshot
        assert len(after['series'])==7 and after['period']['timezone']=='UTC'
        for query in ['days=8','channel=unknown']:
            assert (await operator.get('/api/admin/analytics?'+query)).status_code==422
        assert all(key not in str(after) for key in [str(doc_id),str(job_id),owner.email])

@pytest.mark.asyncio
async def test_transaction_rollback_and_atomic_counter_concurrency(accounts):
    (owner,_,_),_=accounts
    before=await total('process_total')
    ids,_=await history_documents(owner)
    async with AsyncSessionLocal() as db:
        doc_id=ids[0]
        db.add(Job(id=uuid.uuid4(),document_id=doc_id,feature='converter',status='pending'));await db.flush();await db.rollback()
        assert await total('process_total')==before
        job=Job(id=uuid.uuid4(),document_id=doc_id,feature='converter',status='pending');db.add(job);await db.commit();job_id=job.id
    before_done=await total('process_succeeded')
    ready=asyncio.Event();loaded=0
    async def finish():
        nonlocal loaded
        async with AsyncSessionLocal() as db:
            job=await db.get(Job,job_id);loaded+=1
            if loaded==2:ready.set()
            await ready.wait();job.status='done';await db.commit()
    await asyncio.gather(finish(),finish())
    assert await total('process_succeeded')==before_done+1
    async def bump():
        async with AsyncSessionLocal() as db:
            await db.run_sync(lambda sync:increment(sync.connection(),utc_now().date(),'process_total','compressor','guest'));await db.commit()
    n=await total('process_total','compressor','guest');await asyncio.gather(*[bump() for _ in range(8)])
    assert await total('process_total','compressor','guest')==n+8

@pytest.mark.asyncio
async def test_guest_counters_only_anonymous_values(accounts):
    before=await total('process_total','organizer','guest')
    await record_guest_attempt('organizer',utc_now(),True)
    assert await total('process_total','organizer','guest')==before+1
    async with AsyncSessionLocal() as db:
        row=(await db.execute(select(AnalyticsDaily).where(AnalyticsDaily.feature=='organizer',AnalyticsDaily.channel=='guest',AnalyticsDaily.metric=='process_total'))).scalars().first()
        assert set(column.name for column in row.__table__.columns)=={'day','metric','feature','channel','count'}


@pytest.mark.asyncio
async def test_migration_backfill_and_reversible_schema(accounts):
    import importlib.util
    from pathlib import Path
    from sqlalchemy import text
    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from app.db.base import engine
    spec=importlib.util.spec_from_file_location('analytics_migration',Path(__file__).resolve().parents[1]/'alembic/versions/018_analytics.py')
    migration=importlib.util.module_from_spec(spec);spec.loader.exec_module(migration)
    schema='analytics_test_'+uuid.uuid4().hex
    async with engine.begin() as db:
        await db.execute(text(f'CREATE SCHEMA "{schema}"'))
        await db.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        await db.execute(text("CREATE TABLE jobs (id int,feature text,status text,created_at timestamp)"))
        await db.execute(text("CREATE TABLE users (id int,role text,created_at timestamp)"))
        await db.execute(text("CREATE TABLE support_tickets (id int,created_at timestamp)"))
        await db.execute(text("CREATE TABLE support_status_events (after_status text,created_at timestamp)"))
        await db.execute(text("INSERT INTO jobs VALUES (1,'converter','done','2026-11-01'),(2,'compressor','pending','2026-11-02')"))
        await db.execute(text("INSERT INTO users VALUES (1,'user','2026-11-01'),(2,'admin','2026-11-01')"))
        await db.execute(text("INSERT INTO support_tickets VALUES (1,'2026-11-01')"))
        await db.execute(text("INSERT INTO support_status_events VALUES ('done','2026-11-02')"))
        async def run(function):
            def apply(sync):
                with Operations.context(MigrationContext.configure(sync)):function()
            await db.run_sync(apply)
        await run(migration.upgrade)
        metrics=dict((await db.execute(text('SELECT metric,sum(count) FROM analytics_daily GROUP BY metric'))).all())
        assert metrics=={'process_total':2,'process_succeeded':1,'registrations':1,'tickets_created':1,'ticket_completed':1}
        assert (await db.execute(text('SELECT analytics_finalized FROM jobs ORDER BY id'))).scalars().all()==[True,False]
        await run(migration.downgrade);await run(migration.upgrade)
        assert dict((await db.execute(text('SELECT metric,sum(count) FROM analytics_daily GROUP BY metric'))).all())==metrics
        await db.execute(text('SET LOCAL search_path TO public'))
        await db.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
