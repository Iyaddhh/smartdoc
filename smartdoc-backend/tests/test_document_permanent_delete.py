import asyncio
import uuid
from pathlib import Path
import pytest
from sqlalchemy import select, func
from app.db.base import AsyncSessionLocal
from app.models.document import Document
from app.models.document_audit import DocumentAudit
from app.models.job import Job
from test_cookie_workspace import accounts, client, login, mutate
from history_fixtures import history_documents

async def records(owner):
    ids,paths=await history_documents(owner)
    async with AsyncSessionLocal() as db:
        rows=(await db.execute(select(Document).where(Document.id.in_(ids)).order_by(Document.id))).scalars().all()
        for row in rows:
            db.add(Job(id=uuid.uuid4(),document_id=row.id,feature='upload',status='done'))
            db.add(DocumentAudit(id=uuid.uuid4(),owner_id=owner.id,actor_id=owner.id,document_id=row.id,action='uploaded',outcome='success'))
        await db.commit()
        return rows,paths,None

@pytest.mark.asyncio
async def test_hard_delete_files_history_jobs_and_audit(accounts):
    (owner,other,_),_=accounts
    rows,paths,item_id=await records(owner)
    other_rows,other_paths,_=await records(other)
    async with await client() as user:
        await login(user,owner)
        target=rows[0].id
        assert (await user.delete(f'/api/documents/{target}/permanent')).status_code==403
        result=await mutate(user,f'/api/documents/{target}/permanent',method='DELETE')
        assert result.status_code==200,result.text
        assert (await user.get(f'/api/documents/{target}')).status_code==404
        history=(await user.get('/api/documents')).json()['data']['items']
        assert all(row['id']!=str(target) for row in history)
        async with AsyncSessionLocal() as db:
            assert await db.get(Document,target) is None
            assert await db.scalar(select(func.count()).select_from(Job).where(Job.document_id==target))==0
            assert await db.scalar(select(func.count()).select_from(DocumentAudit).where(DocumentAudit.document_id==target))==0
        result=await mutate(user,'/api/documents/batch-permanent-delete',{'ids':[str(rows[1].id),str(rows[1].id)]})
        assert result.status_code==200 and result.json()['data']['deleted_count']==1
        assert not any(p.exists() for p in paths)
        assert all(p.exists() for p in other_paths)
        async with AsyncSessionLocal() as db:
            assert await db.get(Document,other_rows[0].id) is not None

@pytest.mark.asyncio
async def test_all_targets_validated_before_unlink_and_active_job_guard(accounts):
    (owner,other,_),_=accounts
    rows,paths,_=await records(owner);others,other_paths,_=await records(other)
    async with await client() as user:
        await login(user,owner)
        result=await mutate(user,'/api/documents/batch-permanent-delete',{'ids':[str(rows[0].id),str(others[0].id)]})
        assert result.status_code==404 and all(p.exists() for p in paths+other_paths)
        async with AsyncSessionLocal() as db:
            job=(await db.execute(select(Job).where(Job.document_id==rows[0].id))).scalar_one();job.status='processing';await db.commit()
        assert (await mutate(user,f'/api/documents/{rows[0].id}/permanent',method='DELETE')).status_code==409
        assert all(p.exists() for p in paths)
        assert (await mutate(user,'/api/documents/batch-permanent-delete',{'ids':[]})).status_code==422
