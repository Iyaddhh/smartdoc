"""Penutupan/penghapusan bantuan hanya pada database disposable."""
import asyncio
import importlib.util
import uuid
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import AsyncSessionLocal, engine
from app.models.support import SupportTicket, SupportMessage, SupportRead, SupportStatusEvent
from app.models.user import User
from test_cookie_workspace import accounts, client, login, mutate
from test_support import seed, read, transition


async def seeded(owner, status):
    ticket = await seed(owner)
    async with AsyncSessionLocal() as db:
        row = await db.get(SupportTicket, uuid.UUID(ticket['id']))
        row.status = status
        await db.commit()
    return ticket, '/api/admin/support/' + ticket['id'], '/api/support/' + ticket['id']


async def counts(ticket_id):
    async with AsyncSessionLocal() as db:
        return [await db.scalar(select(func.count()).select_from(model).where(column == uuid.UUID(ticket_id)))
                for model, column in [(SupportTicket, SupportTicket.id), (SupportMessage, SupportMessage.ticket_id),
                                      (SupportRead, SupportRead.ticket_id), (SupportStatusEvent, SupportStatusEvent.ticket_id)]]


@pytest.mark.asyncio
@pytest.mark.parametrize('current', ['todo', 'in_progress', 'in_review'])
async def test_force_close_admin_only_terminal_replay_filter_and_history(accounts, current):
    (owner, outsider, admin), _ = accounts
    ticket, path, user_path = await seeded(owner, current)
    async with await client() as operator, await client() as user, await client() as other:
        await login(operator, admin); await login(user, owner); await login(other, outsider)
        change = {'status': 'force_closed', 'expected_version': 1}
        assert (await mutate(other, user_path+'/status', change, method='PATCH')).status_code == 404
        assert (await mutate(user, user_path+'/status', change, method='PATCH')).status_code == 403
        assert (await operator.patch(path+'/status', json=change)).status_code == 403
        assert (await mutate(operator, path+'/status', {**change, 'expected_version': 2}, method='PATCH')).status_code == 409
        await transition(operator, path, 'force_closed')
        result = await read(user, user_path)
        assert result['ticket']['status'] == 'force_closed' and result['ticket']['version'] == 2
        assert result['events'][-1]['before'] == current and result['events'][-1]['after'] == 'force_closed'
        assert result['events'][-1]['role'] == 'admin'
        for browser, root in [(operator, '/api/admin/support'), (user, '/api/support')]:
            assert any(item['id'] == ticket['id'] for item in (await read(browser, root+'?status=force_closed'))['items'])
            reply = {'body': 'Tidak boleh masuk', 'nonce': str(uuid.uuid4())}
            assert (await mutate(browser, root+'/'+ticket['id']+'/messages', reply)).status_code == 409
        for status in ['in_progress', 'done', 'force_closed']:
            response = await mutate(user, user_path+'/status', {'status': status, 'expected_version': 2}, method='PATCH')
            assert response.status_code in (403,409)
        async with AsyncSessionLocal() as db:
            first = await db.get(SupportMessage, (uuid.UUID(ticket['id']), 1))
            replay = {'body': first.body, 'nonce': str(first.nonce)}
        assert (await mutate(user, user_path+'/messages', replay)).status_code == 200
        assert await read(user,user_path) == result


@pytest.mark.asyncio
@pytest.mark.parametrize('current', ['done', 'force_closed'])
async def test_hard_delete_terminal_removes_all_dependents_and_not_other_tickets(accounts, current):
    (owner, other, admin), _ = accounts
    ticket, path, user_path = await seeded(owner, current)
    protected, _, protected_path = await seeded(other, 'todo')
    async with await client() as operator, await client() as user:
        await login(operator, admin); await login(user, owner)
        assert (await mutate(operator, path+'/read', {'sequence':1})).status_code == 200
        assert (await mutate(user, user_path+'/read', {'sequence':1})).status_code == 200
        assert await counts(ticket['id']) == [1,1,2,1]
        body = {'expected_version':1}
        assert (await mutate(user, path, body, method='DELETE')).status_code == 403
        assert (await mutate(user, user_path, body, method='DELETE')).status_code == 405
        assert (await operator.request('DELETE',path, json=body)).status_code == 403
        assert (await mutate(operator, path, {**body,'extra': True}, method='DELETE')).status_code == 422
        assert (await mutate(operator, path, {'expected_version':2}, method='DELETE')).status_code == 409
        assert await counts(ticket['id']) == [1,1,2,1]
        result = await mutate(operator, path, body, method='DELETE')
        assert result.status_code == 200 and result.json()['success']
        assert await counts(ticket['id']) == [0,0,0,0]
        assert await counts(protected['id']) == [1,1,0,1]
        for browser, root in [(operator,'/api/admin/support'),(user,'/api/support')]:
            assert (await browser.get(root+'/'+ticket['id'])).status_code == 404
            assert all(item['id'] != ticket['id'] for item in (await read(browser,root))['items'])
            assert (await mutate(browser, root+'/'+ticket['id']+'/read', {'sequence':1})).status_code == 404
        assert (await read(user,'/api/support/unread'))['count'] == 0
        assert (await mutate(operator,path,body,method='DELETE')).status_code == 404
        async with AsyncSessionLocal() as db:
            assert await db.get(User,owner.id) is not None
            assert await db.get(User,admin.id) is not None


@pytest.mark.asyncio
@pytest.mark.parametrize('current', ['todo','in_progress','in_review'])
async def test_active_tickets_cannot_be_deleted(accounts, current):
    (owner, _, admin), _ = accounts
    ticket, path, _ = await seeded(owner,current)
    async with await client() as operator:
        await login(operator,admin)
        before = await read(operator,path)
        assert (await mutate(operator,path,{'expected_version':1},method='DELETE')).status_code == 409
        assert await read(operator,path) == before


@pytest.mark.asyncio
async def test_force_closed_not_counted_in_active_quota_and_done_cannot_be_forced(accounts):
    (owner, _, admin), _ = accounts
    ticket, path, _ = await seeded(owner,'done')
    async with await client() as operator:
        await login(operator,admin)
        assert (await mutate(operator,path+'/status',{'status':'force_closed','expected_version':1},method='PATCH')).status_code == 409
        for _ in range(10):
            await seeded(owner,'force_closed')
        await seed(owner)


@pytest.mark.asyncio
async def test_delete_failure_rolls_back_dependents(accounts, monkeypatch):
    (owner, _, admin), _ = accounts
    ticket,path,_ = await seeded(owner,'done')
    original = AsyncSession.delete
    async def fail(self, instance):
        if isinstance(instance,SupportTicket):
            raise RuntimeError('Synthetic failure after dependent deletion')
        return await original(self,instance)
    async with await client() as operator:
        await login(operator,admin)
        await mutate(operator,path+'/read',{'sequence':1})
        before = await read(operator,path)
        monkeypatch.setattr(AsyncSession,'delete',fail)
        result = await mutate(operator,path,{'expected_version':1},method='DELETE')
        assert result.status_code == 503 and 'Synthetic failure' not in result.text
        assert await counts(ticket['id']) == [1,1,1,1]
        assert await read(operator,path) == before


@pytest.mark.asyncio
async def test_delete_vs_reopen_and_read_races_preserve_integrity(accounts):
    (owner, _, admin), _ = accounts
    async with await client() as operator, await client() as user:
        await login(operator,admin);await login(user,owner)
        ticket,path,user_path = await seeded(owner,'done')
        results = await asyncio.gather(
            mutate(operator,path,{'expected_version':1},method='DELETE'),
            mutate(user,user_path+'/status',{'expected_version':1,'status':'in_progress'},method='PATCH'))
        assert sum(r.status_code==200 for r in results) == 1
        assert all(r.status_code in (200,404,409) for r in results)
        if results[0].status_code == 200:
            assert await counts(ticket['id']) == [0,0,0,0]
        else:
            assert (await read(user,user_path))['ticket']['status'] == 'in_progress'
            assert await counts(ticket['id']) == [1,1,0,2]
        ticket,path,user_path = await seeded(owner,'force_closed')
        results = await asyncio.gather(
            mutate(operator,path,{'expected_version':1},method='DELETE'),
            mutate(user,user_path+'/read',{'sequence':1}))
        assert results[0].status_code == 200 and results[1].status_code in (200,404)
        assert await counts(ticket['id']) == [0,0,0,0]


@pytest.mark.asyncio
async def test_force_close_vs_reply_snapshot_race(accounts):
    (owner, _, admin), _ = accounts
    ticket,path,user_path = await seeded(owner,'todo')
    async with await client() as operator, await client() as user:
        await login(operator,admin);await login(user,owner)
        results = await asyncio.gather(
            mutate(operator,path+'/status',{'status':'force_closed','expected_version':1},method='PATCH'),
            mutate(user,user_path+'/messages',{'body':'Racing synthetic reply','nonce':str(uuid.uuid4())}))
        assert sorted(r.status_code for r in results) == [200,409]
        detail = await read(operator,path)
        assert detail['ticket']['version'] == 2
        assert detail['ticket']['message_count'] == (1 if results[0].status_code==200 else 2)


@pytest.mark.asyncio
async def test_force_close_migration_preserves_history_and_safe_downgrade():
    location = Path(__file__).resolve().parents[1]/'alembic/versions/016_support_force_close.py'
    spec = importlib.util.spec_from_file_location('force_close_migration',location)
    migration = importlib.util.module_from_spec(spec);spec.loader.exec_module(migration)
    async with engine.begin() as connection:
        await connection.execute(text("CREATE TEMP TABLE support_tickets (id int, status varchar(20) CONSTRAINT ck_support_tickets_status CHECK (status IN ('todo','in_progress','in_review','done')), version int) ON COMMIT DROP"))
        await connection.execute(text("CREATE TEMP TABLE support_status_events (before_status varchar(20), after_status varchar(20)) ON COMMIT DROP"))
        await connection.execute(text("INSERT INTO support_tickets VALUES (1,'todo',7),(2,'done',9)"))
        await connection.execute(text("INSERT INTO support_status_events VALUES ('in_review','done')"))
        async def run(function):
            def apply(sync_connection):
                with Operations.context(MigrationContext.configure(sync_connection)):
                    function()
            await connection.run_sync(apply)
        async def snapshot():
            return (await connection.execute(text('SELECT * FROM support_tickets ORDER BY id'))).all()
        before = await snapshot()
        await run(migration.upgrade)
        assert await snapshot() == before
        await run(migration.downgrade)
        assert await snapshot() == before
        await run(migration.upgrade)
        await connection.execute(text("INSERT INTO support_tickets VALUES (3,'force_closed',1)"))
        with pytest.raises(RuntimeError,match='Downgrade diblokir'):
            await run(migration.downgrade)
        await connection.execute(text("DELETE FROM support_tickets WHERE id=3"))
        await connection.execute(text("INSERT INTO support_status_events VALUES ('todo','force_closed')"))
        with pytest.raises(RuntimeError,match='Downgrade diblokir'):
            await run(migration.downgrade)
