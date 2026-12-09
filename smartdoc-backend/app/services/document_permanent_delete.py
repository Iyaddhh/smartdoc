"""Owner-scoped permanent history removal; validate all targets before unlink."""
from fastapi import HTTPException
from sqlalchemy import select, delete, func
from app.models.document import Document
from app.models.document_audit import DocumentAudit
from app.models.job import Job
from app.services.document_policy import DocumentAction
from app.services.document_storage import locked_document, remove_files

async def permanently_delete_documents(db, user_id, ids):
    ids=sorted(set(ids))
    rows=[]
    for document_id in ids:
        document=await locked_document(db, document_id, user_id, DocumentAction.DELETE)
        if document.status in {'pending','processing'}:
            raise HTTPException(409,'Tunggu proses selesai sebelum menghapus permanen.')
        rows.append(document)
    active=await db.scalar(select(func.count()).select_from(Job).where(Job.document_id.in_(ids),Job.status.in_(('pending','processing'))))
    if active:
        raise HTTPException(409,'Masih ada proses aktif pada dokumen terpilih.')
    for document in rows:
        await remove_files(db,document)
    await db.execute(delete(DocumentAudit).where(DocumentAudit.document_id.in_(ids)))
    await db.execute(delete(Job).where(Job.document_id.in_(ids)))
    for document in rows:
        await db.delete(document)
    await db.commit()
    return len(rows)
