"""Owned document queries for the processing history API."""
from sqlalchemy import func, or_, select

from app.models.document import Document
from app.services.document_policy import document_scope

# Legacy OCR records and removed workspace uploads are not processing history.
HIDDEN_FEATURES = ("ocr", "upload")


async def owned_feature_counts(db, user_id):
    rows = (await db.execute(select(Document.feature, func.count()).where(
        document_scope(user_id), Document.feature.notin_(HIDDEN_FEATURES)).group_by(Document.feature))).all()
    counts = {feature: count for feature, count in rows}
    return {"total": sum(counts.values()), **{feature: counts.get(feature, 0) for feature in (
        "converter", "compressor", "splitter", "merger", "watermark", "organizer", "page_numbers")}}


async def list_owned_documents(db, user_id, *, page=1, limit=50, search="",
                               feature=None, search_original=False):
    filters = [document_scope(user_id), Document.feature.notin_(HIDDEN_FEATURES)]
    if feature:
        filters.append(Document.feature == feature)
    if search.strip():
        name_matches = Document.custom_name.ilike(f"%{search.strip()}%")
        filters.append(or_(name_matches, Document.original_file.ilike(f"%{search.strip()}%"))
                       if search_original else name_matches)
    count = (await db.execute(select(func.count()).select_from(Document).where(*filters))).scalar_one()
    rows = (await db.execute(select(Document).where(*filters)
                            .order_by(Document.created_at.desc(), Document.id.desc())
                            .offset((page - 1) * limit).limit(limit))).scalars().all()
    return count, rows
