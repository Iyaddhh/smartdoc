"""Support integration: owner boundaries, state races, unread and idempotency."""
import asyncio
import uuid
import pytest
from sqlalchemy import select, func
from app.db.base import AsyncSessionLocal
from app.models.support import SupportTicket, SupportMessage, SupportStatusEvent
from app.models.user import User
from app.core.security import hash_password
from app.services import support
from app.api.support import TicketInput
from test_cookie_workspace import accounts, client, login, mutate


def ticket_body(**changes):
    return {"title": "Konversi bermasalah", "kind": "issue", "body": "Pesan sintetis pertama", "nonce": str(uuid.uuid4()), **changes}


async def create(browser, **changes):
    response = await mutate(browser, "/api/support", ticket_body(**changes))
    assert response.status_code == 201, response.text
    return response.json()["data"]


async def seed(owner, **changes):
    async with AsyncSessionLocal() as db:
        return await support.create_ticket(db, owner, TicketInput(**ticket_body(**changes)))


async def read(browser, path):
    response = await browser.get(path)
    assert response.status_code == 200, response.text
    return response.json()["data"]


async def transition(browser, path, status):
    current = await read(browser, path)
    response = await mutate(browser, path + '/status', {'status': status, 'expected_version': current['ticket']['version']}, method='PATCH')
    assert response.status_code == 200, response.text
    return response.json()['data']


@pytest.mark.asyncio
async def test_support_end_to_end_roles_reply_status_and_reopen(accounts):
    (owner, _, admin), _ = accounts
    async with await client() as user, await client() as operator:
        await login(user, owner); await login(operator, admin)
        ticket = await create(user, title="  Bantuan konversi  ", body="  <script>synthetic</script>  ")
        assert ticket["title"] == "Bantuan konversi" and ticket["number"].startswith("SD-")
        path = f'/api/support/{ticket["id"]}'; admin_path = path.replace('/api/support','/api/admin/support')
        detail = await read(user, path)
        assert detail["messages"][0]["body"] == "<script>synthetic</script>" and "owner" not in detail["ticket"]
        response = await mutate(operator, admin_path+"/messages", {"body": "Kami periksa", "nonce": str(uuid.uuid4())})
        assert response.status_code == 200
        detail = await read(user, path)
        assert detail["ticket"]["status"] == "todo"
        assert detail["messages"][-1]["role"] == "admin" and "author_id" not in detail["messages"][-1]
        await transition(operator, admin_path, 'in_progress')
        assert (await mutate(user, path+"/messages", {"body": "Terima kasih", "nonce": str(uuid.uuid4())})).status_code == 200
        detail = await read(operator, admin_path)
        assert detail["ticket"]["status"] == "in_progress" and detail["ticket"]["owner"]["email"] == owner.email
        await transition(operator, admin_path, 'in_review')
        await transition(user, path, 'done')
        assert (await mutate(user, path+"/messages", {"body": "Masih perlu bantuan", "nonce": str(uuid.uuid4())})).status_code == 409
        await transition(user, path, 'in_progress')
        detail = await read(user, path)
        assert detail["ticket"]["status"] == "in_progress" and len(detail["events"]) == 5


@pytest.mark.asyncio
async def test_support_owner_boundary_on_every_operation(accounts):
    (owner, other, admin), _ = accounts
    ticket = await seed(owner)
    path = f'/api/support/{ticket["id"]}'
    async with await client() as outsider, await client() as guest, await client() as operator:
        await login(outsider, other); await login(operator, admin)
        assert (await read(outsider, "/api/support"))["total"] == 0
        assert (await read(outsider, "/api/support/unread"))["count"] == 0
        assert (await outsider.get(path)).status_code == 404
        for suffix, body, method in [("/messages", {"body":"bad", "nonce":str(uuid.uuid4())}, "POST"),
                ("/read", {"sequence":1}, "POST"), ("/status", {"status":"in_progress","expected_version":1}, "PATCH")]:
            assert (await mutate(outsider, path+suffix, body, method=method)).status_code == 404
        assert (await guest.get("/api/support")).status_code == 401
        assert (await guest.get("/api/admin/support")).status_code == 401
        assert (await outsider.get("/api/admin/support")).status_code == 403
        assert (await operator.get("/api/support")).status_code == 403
        assert (await mutate(operator,"/api/support",ticket_body())).status_code == 403


@pytest.mark.asyncio
async def test_support_nonce_replays_concurrent_create_and_reply(accounts):
    (owner, _, _), _ = accounts
    async with await client() as browser:
        await login(browser, owner)
        body = ticket_body()
        replies = await asyncio.gather(mutate(browser,"/api/support",body), mutate(browser,"/api/support",body))
        assert [r.status_code for r in replies] == [201,201]
        assert replies[0].json()["data"]["id"] == replies[1].json()["data"]["id"]
        assert (await mutate(browser,"/api/support",{**body,"title":"Berbeda"})).status_code == 409
        path = '/api/support/'+replies[0].json()["data"]["id"]
        message = {"body":"Balasan unik", "nonce":str(uuid.uuid4())}
        replies = await asyncio.gather(mutate(browser,path+'/messages',message),mutate(browser,path+'/messages',message))
        assert [r.status_code for r in replies] == [200,200]
        assert (await read(browser,path))["ticket"]["message_count"] == 2
        assert (await mutate(browser,path+'/messages',{**message,"body":"Isi berbeda"})).status_code == 409


@pytest.mark.asyncio
async def test_support_per_admin_receipts_and_observed_cursor_never_regress(accounts):
    (owner, _, admin), _ = accounts
    async with AsyncSessionLocal() as db:
        second = User(id=uuid.uuid4(),username='support_'+uuid.uuid4().hex,email=uuid.uuid4().hex+'@example.com',
                      role='admin',is_active=True,email_verified=True,hashed_password=hash_password('test-password'))
        db.add(second);await db.commit()
    ticket = await seed(owner);path='/api/admin/support/'+ticket['id']
    async with await client() as first, await client() as another, await client() as user:
        await login(first,admin);await login(another,second);await login(user,owner)
        assert (await read(first,'/api/admin/support/unread'))['count'] >= 1
        await read(first,path)  # GET is not an acknowledgement.
        assert (await read(first,path))['ticket']['unread']
        assert (await mutate(first,path+'/read',{'sequence':1})).status_code==200
        assert not (await read(first,path))['ticket']['unread']
        assert (await read(another,path))['ticket']['unread']
        await mutate(user,'/api/support/'+ticket['id']+'/messages',{'body':'Pesan baru','nonce':str(uuid.uuid4())})
        await mutate(first,path+'/read',{'sequence':1})  # A late acknowledgement cannot consume new messages.
        assert (await read(first,path))['ticket']['unread']
        await mutate(first,path+'/read',{'sequence':2});await mutate(first,path+'/read',{'sequence':0})
        assert not (await read(first,path))['ticket']['unread']
        assert (await mutate(first,path+'/read',{'sequence':200})).status_code==422


@pytest.mark.asyncio
async def test_support_status_conflict_and_user_transition_restrictions(accounts):
    (owner, _, admin), _ = accounts
    ticket=await seed(owner);path='/api/admin/support/'+ticket['id']
    async with await client() as operator, await client() as user:
        await login(operator,admin);await login(user,owner)
        responses=await asyncio.gather(
            mutate(operator,path+'/status',{'status':'in_progress','expected_version':1},method='PATCH'),
            mutate(operator,path+'/status',{'status':'in_progress','expected_version':1},method='PATCH'))
        assert sorted(r.status_code for r in responses)==[200,409]
        detail=await read(user,'/api/support/'+ticket['id'])
        assert (await mutate(user,'/api/support/'+ticket['id']+'/status',{'status':'in_review','expected_version':detail['ticket']['version']},method='PATCH')).status_code==403


@pytest.mark.asyncio
@pytest.mark.parametrize('changes',[{'title':'  '},{'body':'\n '},{'kind':'other'},{'owner_id':str(uuid.uuid4())},
    {'body':'x'*5001},{'nonce':'invalid'},{'title':'x'*161}])
async def test_support_input_validation(accounts,changes):
    (owner,_,_),_=accounts
    async with await client() as browser:
        await login(browser,owner)
        assert (await mutate(browser,'/api/support',ticket_body(**changes))).status_code==422


@pytest.mark.asyncio
async def test_support_csrf_and_create_rate_limit(accounts):
    (owner,_,_),_=accounts
    async with await client() as browser:
        await login(browser,owner)
        assert (await browser.post('/api/support',json=ticket_body())).status_code==403
        for _ in range(5):await create(browser)
        assert (await mutate(browser,'/api/support',ticket_body())).status_code==429


@pytest.mark.asyncio
async def test_support_open_limit_and_reopen_capacity(accounts):
    (owner,_,admin),_=accounts
    tickets=[await seed(owner) for _ in range(10)]
    async with await client() as browser, await client() as operator:
        await login(browser,owner);await login(operator,admin)
        assert (await mutate(browser,'/api/support',ticket_body())).status_code==409
        path='/api/admin/support/'+tickets[0]['id']
        await transition(operator,path,'in_progress')
        await transition(operator,path,'in_review')
        approved=await transition(browser,path.replace('/api/admin/support','/api/support'),'done')
        await create(browser)
        response=await mutate(browser,'/api/support/'+tickets[0]['id']+'/status',{'status':'in_progress','expected_version':approved['version']},method='PATCH')
        assert response.status_code==409


@pytest.mark.asyncio
async def test_support_filters_pagination_bounded_messages_and_metadata(accounts):
    (owner,_,admin),_=accounts
    ticket=await seed(owner,kind='feedback',title='Saran sintetis')
    async with AsyncSessionLocal() as db:
        row=await db.get(SupportTicket,uuid.UUID(ticket['id']))
        row.message_count=60;row.last_user_sequence=60
        db.add_all([SupportMessage(ticket_id=row.id,sequence=i,author_id=owner.id,author_role='user',body=f'Pesan {i}',nonce=uuid.uuid4()) for i in range(2,61)])
        await db.commit()
    async with await client() as browser,await client() as operator:
        await login(browser,owner);await login(operator,admin)
        rows=await read(operator,'/api/admin/support?kind=feedback&status=todo&unread=true&search='+owner.email)
        assert any(t['id']==ticket['id'] for t in rows['items']) and rows['page_size']==20
        assert (await read(browser,'/api/support?search='+ticket['number']))['total']==1
        assert (await read(browser,'/api/support?search='+owner.email))['total']==0
        detail=await read(browser,'/api/support/'+ticket['id'])
        assert len(detail['messages'])==50 and detail['messages'][0]['sequence']==11 and detail['next_before']==11
        previous=await read(browser,'/api/support/'+ticket['id']+'?before=11')
        assert len(previous['messages'])==10 and previous['next_before'] is None
        assert (await browser.get('/api/support?status=invalid')).status_code==422


@pytest.mark.asyncio
async def test_support_transaction_rollback_and_redacted_errors(accounts,monkeypatch,capsys):
    (owner,_,_),_=accounts
    secret='synthetic-private-support-text'
    def fail(*_args):raise RuntimeError(secret)
    monkeypatch.setattr(support,'status_event',fail)
    body=ticket_body(body=secret)
    async with await client() as browser:
        await login(browser,owner)
        response=await mutate(browser,'/api/support',body)
        assert response.status_code==503 and secret not in response.text
        assert secret not in capsys.readouterr().out
    async with AsyncSessionLocal() as db:
        assert (await db.execute(select(func.count()).select_from(SupportTicket).where(SupportTicket.create_nonce==uuid.UUID(body['nonce'])))).scalar_one()==0


@pytest.mark.asyncio
async def test_support_message_cap_replay_survives_closed_ticket(accounts):
    (owner,_,admin),_=accounts
    ticket=await seed(owner);path='/api/support/'+ticket['id']
    async with await client() as browser,await client() as operator:
        await login(browser,owner);await login(operator,admin)
        body={'body':'Replay aman','nonce':str(uuid.uuid4())}
        assert (await mutate(browser,path+'/messages',body)).status_code==200
        admin_path=path.replace('/api/support','/api/admin/support')
        await transition(operator,admin_path,'in_progress')
        await transition(operator,admin_path,'in_review')
        await transition(browser,path,'done')
        assert (await mutate(browser,path+'/messages',body)).status_code==200
        async with AsyncSessionLocal() as db:
            row=await db.get(SupportTicket,uuid.UUID(ticket['id']));row.status='in_progress';row.message_count=200;await db.commit()
        assert (await mutate(browser,path+'/messages',{'body':'Batas','nonce':str(uuid.uuid4())})).status_code==409


@pytest.mark.asyncio
@pytest.mark.parametrize('role',['user','admin'])
async def test_support_reply_rate_shared_across_tickets(accounts,role):
    (owner,_,admin),_=accounts
    tickets=[await seed(owner) for _ in range(2)]
    async with await client() as browser:
        await login(browser,admin if role=='admin' else owner)
        root='/api/admin/support/' if role=='admin' else '/api/support/'
        for index in range(20):
            response=await mutate(browser,root+tickets[index%2]['id']+'/messages',{'body':'Terbatas','nonce':str(uuid.uuid4())})
            assert response.status_code==200
        response=await mutate(browser,root+tickets[0]['id']+'/messages',{'body':'Batas','nonce':str(uuid.uuid4())})
        assert response.status_code==429 and response.headers['Retry-After']=='60'
        assert (await read(browser,root+tickets[0]['id']))['ticket']['message_count']==11


@pytest.mark.asyncio
async def test_support_pagination_and_racing_active_admission(accounts):
    (owner,_,admin),_=accounts
    for _ in range(21):
        ticket=await seed(owner)
        async with AsyncSessionLocal() as db:
            row=await db.get(SupportTicket,uuid.UUID(ticket['id']));row.status='done';await db.commit()
    for _ in range(9):await seed(owner)
    async with await client() as browser,await client() as operator:
        await login(browser,owner);await login(operator,admin)
        page=await read(browser,'/api/support?page=1');second=await read(browser,'/api/support?page=2')
        assert page['total']==30 and len(page['items'])==20 and len(second['items'])==10
        assert not {t['id'] for t in page['items']} & {t['id'] for t in second['items']}
        responses=await asyncio.gather(mutate(browser,'/api/support',ticket_body()),mutate(browser,'/api/support',ticket_body()))
        assert sorted(r.status_code for r in responses)==[201,409]
