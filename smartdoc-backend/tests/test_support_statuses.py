"""Empat status bantuan dan migrasi yang mempertahankan data lama."""
import importlib.util
import uuid
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import text

from app.db.base import engine
from test_cookie_workspace import accounts, client, login, mutate
from test_support import create, read, seed, transition
from app.db.base import AsyncSessionLocal
from app.models.support import SupportTicket


@pytest.mark.asyncio
async def test_new_support_workflow_filters_history_and_stale_guard(accounts):
    (owner, _, admin), _ = accounts
    async with await client() as user, await client() as operator:
        await login(user, owner)
        await login(operator, admin)
        ticket = await create(user)
        assert ticket['status'] == 'todo'
        path = f"/api/support/{ticket['id']}"
        admin_path = path.replace('/api/support', '/api/admin/support')
        assert (await mutate(user, path + '/messages', {'body': 'Tambahan sintetis', 'nonce': str(uuid.uuid4())})).status_code == 200
        detail = await read(operator, admin_path)
        assert detail['ticket']['status'] == 'todo'
        assert (await mutate(operator, admin_path + '/messages', {'body': 'Silakan tinjau hasil', 'nonce': str(uuid.uuid4())})).status_code == 200
        detail = await read(user, path)
        assert detail['ticket']['status'] == 'todo' and len(detail['events']) == 1
        await transition(operator, admin_path, 'in_progress')
        assert (await mutate(operator, admin_path + '/messages', {'body': 'Catatan pekerjaan', 'nonce': str(uuid.uuid4())})).status_code == 200
        detail = await read(user, path)
        assert detail['ticket']['status'] == 'in_progress' and len(detail['events']) == 2
        await transition(operator, admin_path, 'in_review')
        for root, browser in [('/api/support', user), ('/api/admin/support', operator)]:
            for status in ('todo', 'in_progress', 'in_review', 'done'):
                filtered = await read(browser, root + '?status=' + status)
                assert any(item['id'] == ticket['id'] for item in filtered['items']) == (status == 'in_review')
        stale = await mutate(operator, admin_path + '/status', {'status': 'in_progress', 'expected_version': 1}, method='PATCH')
        assert stale.status_code == 409
        assert (await read(user, path))['ticket']['status'] == 'in_review'
        assert (await mutate(user, path + '/messages', {'body': 'Perlu penyesuaian', 'nonce': str(uuid.uuid4())})).status_code == 200
        detail = await read(operator, admin_path)
        assert detail['ticket']['status'] == 'in_review' and len(detail['events']) == 3
        await transition(user, path, 'in_progress')
        await transition(operator, admin_path, 'in_review')
        await transition(user, path, 'done')
        await transition(user, path, 'in_progress')
        detail = await read(user, path)
        assert [event['after'] for event in detail['events']] == ['todo','in_progress','in_review','in_progress','in_review','done','in_progress']
        assert [event['role'] for event in detail['events']] == ['user','admin','admin','user','admin','user','user']


@pytest.mark.asyncio
@pytest.mark.parametrize('status', ['new', 'waiting_user', 'invalid'])
async def test_old_or_unknown_statuses_are_rejected(accounts, status):
    (owner, _, admin), _ = accounts
    async with await client() as user, await client() as operator:
        await login(user, owner)
        await login(operator, admin)
        ticket = await create(user)
        for root, browser in [('/api/support', user), ('/api/admin/support', operator)]:
            assert (await browser.get(root + '?status=' + status)).status_code == 422
            result = await mutate(browser, root + '/' + ticket['id'] + '/status', {'status': status, 'expected_version': 1}, method='PATCH')
            assert result.status_code == 422
        assert (await read(user, '/api/support/' + ticket['id']))['ticket']['status'] == 'todo'


@pytest.mark.asyncio
@pytest.mark.parametrize('status,expected', [('todo',403), ('in_progress',409), ('in_review',403), ('done',409)])
async def test_user_cannot_review_before_admin_submits(accounts, status, expected):
    (owner, _, _), _ = accounts
    async with await client() as user:
        await login(user, owner)
        ticket = await create(user)
        result = await mutate(user, '/api/support/' + ticket['id'] + '/status', {'status': status, 'expected_version': 1}, method='PATCH')
        assert result.status_code == expected


@pytest.mark.asyncio
@pytest.mark.parametrize('role', ['user','admin'])
@pytest.mark.parametrize('current', ['todo','in_progress','in_review','done'])
async def test_role_and_state_transition_matrix_has_no_forbidden_writes(accounts, role, current):
    (owner, _, admin), _ = accounts
    expected = {'admin': {'todo': {'in_progress'}, 'in_progress': {'in_review'}},
                'user': {'in_review': {'done','in_progress'}, 'done': {'in_progress'}}}
    role_targets = {'admin': {'in_progress','in_review'}, 'user': {'in_progress','done'}}
    async with await client() as browser:
        await login(browser, admin if role == 'admin' else owner)
        root = '/api/admin/support/' if role == 'admin' else '/api/support/'
        for target in ('todo','in_progress','in_review','done'):
            ticket = await seed(owner)
            async with AsyncSessionLocal() as db:
                row = await db.get(SupportTicket, uuid.UUID(ticket['id']))
                row.status = current
                await db.commit()
            path = root + ticket['id']
            before = await read(browser, path)
            response = await mutate(browser, path + '/status', {'status': target,'expected_version':1}, method='PATCH')
            wanted = 200 if target in expected[role].get(current,set()) else 403 if target not in role_targets[role] else 409
            assert response.status_code == wanted, (role,current,target,response.text)
            after = await read(browser, path)
            if wanted != 200:
                assert after == before
            else:
                assert after['ticket']['status'] == target and after['ticket']['version'] == 2
                assert after['ticket']['message_count'] == before['ticket']['message_count']
                assert after['events'][-1]['before'] == current and after['events'][-1]['after'] == target


@pytest.mark.asyncio
async def test_customer_review_decisions_race_and_csrf(accounts):
    (owner, _, admin), _ = accounts
    async with await client() as user, await client() as operator:
        await login(user, owner); await login(operator, admin)
        ticket = await create(user)
        path = '/api/support/' + ticket['id']
        admin_path = '/api/admin/support/' + ticket['id']
        await transition(operator, admin_path, 'in_progress')
        ready = await transition(operator, admin_path, 'in_review')
        version = ready['version']
        assert (await user.patch(path + '/status', json={'status':'done','expected_version':version})).status_code == 403
        import asyncio
        replies = await asyncio.gather(*[mutate(user,path+'/status',{'status':status,'expected_version':version},method='PATCH') for status in ('done','in_progress')])
        assert sorted(response.status_code for response in replies) == [200,409]
        detail = await read(user,path)
        assert detail['ticket']['version'] == version + 1
        assert len(detail['events']) == 4 and detail['events'][-1]['role'] == 'user'


@pytest.mark.asyncio
async def test_review_transition_rolls_back_on_history_failure(accounts, monkeypatch):
    from app.services import support
    (owner, _, admin), _ = accounts
    async with await client() as user, await client() as operator:
        await login(user, owner); await login(operator, admin)
        ticket = await create(user)
        path = '/api/support/' + ticket['id']; admin_path = '/api/admin/support/' + ticket['id']
        await transition(operator,admin_path,'in_progress')
        await transition(operator,admin_path,'in_review')
        before = await read(user,path)
        def broken_history(*args):
            raise RuntimeError('Synthetic audit failure')
        monkeypatch.setattr(support,'status_event',broken_history)
        response = await mutate(user,path+'/status',{'status':'done','expected_version':before['ticket']['version']},method='PATCH')
        assert response.status_code == 503
        assert await read(user,path) == before


@pytest.mark.asyncio
async def test_status_migration_preserves_rows_history_and_rolls_back():
    module_spec = importlib.util.spec_from_file_location('support_status_migration', Path(__file__).resolve().parents[1] / 'alembic/versions/015_support_statuses.py')
    migration = importlib.util.module_from_spec(module_spec)
    module_spec.loader.exec_module(migration)
    async with engine.begin() as connection:
        # Shadow only disposable tables for this connection; the real schema,
        # accounts and records in the test database are not downgraded.
        await connection.execute(text("CREATE TEMP TABLE support_tickets (id int PRIMARY KEY, status varchar(20) NOT NULL CHECK (status IN ('new','in_progress','waiting_user','done')), version int, created_at timestamp) ON COMMIT DROP"))
        await connection.execute(text("CREATE TEMP TABLE support_status_events (id int, before_status varchar(20), after_status varchar(20), version int, created_at timestamp) ON COMMIT DROP"))
        await connection.execute(text("CREATE TEMP TABLE support_messages (ticket_id int, body text) ON COMMIT DROP"))
        await connection.execute(text("CREATE TEMP TABLE support_reads (ticket_id int, sequence int) ON COMMIT DROP"))
        old = ['new', 'in_progress', 'waiting_user', 'done']
        for index, status in enumerate(old):
            await connection.execute(text("INSERT INTO support_tickets VALUES (:id,:status,7,'2026-11-01 12:00:00')"), {'id': index, 'status': status})
            await connection.execute(text("INSERT INTO support_status_events VALUES (:id,:before,:after,7,'2026-11-01 12:00:00')"), {'id': index, 'before': None if index == 0 else old[index - 1], 'after': status})
        await connection.execute(text("INSERT INTO support_messages VALUES (0,'Synthetic preserved message')"))
        await connection.execute(text("INSERT INTO support_reads VALUES (0,1)"))
        async def snapshot():
            return {table: (await connection.execute(text(f'SELECT * FROM {table} ORDER BY 1'))).mappings().all()
                    for table in ['support_tickets', 'support_status_events', 'support_messages', 'support_reads']}
        original = await snapshot()
        async def run(function):
            def apply(sync_connection):
                with Operations.context(MigrationContext.configure(sync_connection)):
                    function()
            await connection.run_sync(apply)
        await run(migration.upgrade)
        updated = await snapshot()
        assert [row['status'] for row in updated['support_tickets']] == ['todo', 'in_progress', 'in_review', 'done']
        assert [row['before_status'] for row in updated['support_status_events']] == [None, 'todo', 'in_progress', 'in_review']
        assert [row['after_status'] for row in updated['support_status_events']] == ['todo', 'in_progress', 'in_review', 'done']
        for previous, current in zip(original['support_tickets'], updated['support_tickets']):
            assert (previous['id'], previous['version'], previous['created_at']) == (current['id'], current['version'], current['created_at'])
        assert updated['support_messages'] == original['support_messages']
        assert updated['support_reads'] == original['support_reads']
        await run(migration.downgrade)
        assert await snapshot() == original
        await run(migration.upgrade)
        assert await snapshot() == updated
        checks = await connection.execute(text("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='support_tickets'::regclass AND contype='c'"))
        definition = ' '.join(checks.scalars())
        assert 'todo' in definition and 'in_review' in definition and 'waiting_user' not in definition
