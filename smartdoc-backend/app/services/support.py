"""One policy for support ownership, admission, serialization and state transitions."""
from fastapi import HTTPException
from sqlalchemy import select, func, and_, or_, cast, String, delete
from sqlalchemy.dialects.postgresql import insert
from app.models.support import SupportTicket as Ticket, SupportMessage as Message, SupportRead as Read, SupportStatusEvent as Event
from app.models.user import User
from app.services.auth_sessions import lock_account
from app.core.datetime_utils import utc_now, utc_iso

STATUS_TRANSITIONS = {
    "admin": {"todo": {"in_progress", "force_closed"}, "in_progress": {"in_review", "force_closed"},
              "in_review": {"force_closed"}},
    "user": {"in_review": {"done", "in_progress"}, "done": {"in_progress"}},
}


def scope(actor):
    return [] if actor.role == "admin" else [Ticket.owner_id == actor.id]


def unread_expression(actor):
    latest = Ticket.last_user_sequence if actor.role == "admin" else Ticket.last_admin_sequence
    return latest > func.coalesce(Read.sequence, 0)


def ticket_data(ticket, unread=False, owner=None):
    result = {key: getattr(ticket, key) for key in ("title", "kind", "status", "version", "message_count")}
    result.update(id=str(ticket.id), number=f"SD-{ticket.number:06d}", unread=bool(unread),
                  created_at=utc_iso(ticket.created_at), updated_at=utc_iso(ticket.updated_at))
    if owner is not None:
        result["owner"] = {"id": str(owner.id), "name": owner.display_name or owner.username, "email": owner.email}
    return result


def read_join(actor):
    return and_(Read.ticket_id == Ticket.id, Read.account_id == actor.id)


async def get_ticket(db, actor, ticket_id, lock=False):
    query = select(Ticket).where(Ticket.id == ticket_id, *scope(actor))
    ticket = (await db.execute(query)).scalar_one_or_none()
    if not ticket:
        raise HTTPException(404, "Tiket tidak ditemukan.")
    if lock:
        version = actor.token_version
        owner = await lock_account(db, ticket.owner_id)
        if actor.id == ticket.owner_id and (not owner.is_active or not owner.email_verified
                or owner.role != "user" or owner.token_version != version):
            raise HTTPException(403, "Sesi akun sudah berubah. Silakan masuk kembali.")
        ticket = (await db.execute(select(Ticket).where(Ticket.id == ticket_id, *scope(actor))
                    .with_for_update().execution_options(populate_existing=True))).scalar_one_or_none()
        if ticket is None:
            raise HTTPException(404, "Tiket tidak ditemukan.")
    return ticket


async def active_limit(db, owner_id):
    count = (await db.execute(select(func.count()).select_from(Ticket).where(
        Ticket.owner_id == owner_id, Ticket.status.notin_(("done", "force_closed"))))).scalar_one()
    if count >= 10:
        raise HTTPException(409, "Maksimal 10 tiket belum selesai. Lanjutkan percakapan pada tiket yang sudah ada.")


def status_event(db, ticket, actor, before):
    db.add(Event(ticket_id=ticket.id, version=ticket.version, actor_id=actor.id, actor_role=actor.role,
                 before_status=before, after_status=ticket.status, created_at=ticket.updated_at))


async def mark_read(db, actor, ticket, sequence):
    if sequence > ticket.message_count:
        raise HTTPException(422, "Urutan pesan belum tersedia.")
    stmt = insert(Read).values(ticket_id=ticket.id, account_id=actor.id, sequence=sequence)
    await db.execute(stmt.on_conflict_do_update(index_elements=[Read.ticket_id, Read.account_id],
        set_={"sequence": func.greatest(Read.sequence, stmt.excluded.sequence)}))


async def create_ticket(db, actor, body):
    version = actor.token_version
    owner = await lock_account(db, actor.id)
    if not owner.is_active or not owner.email_verified or owner.role != "user" or owner.token_version != version:
        raise HTTPException(403, "Sesi akun sudah berubah. Silakan masuk kembali.")
    existing = (await db.execute(select(Ticket).where(Ticket.owner_id == actor.id, Ticket.create_nonce == body.nonce))).scalar_one_or_none()
    if existing:
        initial = await db.get(Message, (existing.id, 1))
        if (existing.title, existing.kind, initial.body) != (body.title, body.kind, body.body):
            raise HTTPException(409, "ID pengiriman sudah digunakan untuk isi tiket yang berbeda.")
        return ticket_data(existing)
    await active_limit(db, actor.id)
    now = utc_now()
    ticket = Ticket(owner_id=actor.id, title=body.title, kind=body.kind, status="todo", create_nonce=body.nonce,
                    version=1, message_count=1, last_user_sequence=1, last_admin_sequence=0, created_at=now, updated_at=now)
    db.add(ticket)
    await db.flush()
    db.add(Message(ticket_id=ticket.id, sequence=1, author_id=actor.id, author_role="user", body=body.body,
                   nonce=body.nonce, created_at=now))
    status_event(db, ticket, actor, None)
    await db.commit()
    return ticket_data(ticket)


async def reply(db, actor, ticket_id, body):
    ticket = await get_ticket(db, actor, ticket_id, lock=True)
    previous = (await db.execute(select(Message).where(Message.ticket_id == ticket.id,
        Message.author_id == actor.id, Message.nonce == body.nonce))).scalar_one_or_none()
    if previous:
        if previous.body != body.body:
            raise HTTPException(409, "ID pengiriman sudah digunakan untuk pesan yang berbeda.")
        return {"sequence": previous.sequence, "ticket_id": str(ticket.id)}
    if ticket.status == "done":
        raise HTTPException(409, "Buka kembali tiket sebelum mengirim balasan.")
    if ticket.status == "force_closed":
        raise HTTPException(409, "Tiket telah ditutup paksa dan tidak menerima balasan baru.")
    if ticket.message_count >= 200:
        raise HTTPException(409, "Batas 200 pesan tercapai. Buat tiket baru dengan menyebut nomor tiket ini.")
    ticket.message_count += 1
    ticket.version += 1
    ticket.updated_at = utc_now()
    if actor.role == "admin":
        ticket.last_admin_sequence = ticket.message_count
    else:
        ticket.last_user_sequence = ticket.message_count
    db.add(Message(ticket_id=ticket.id, sequence=ticket.message_count, author_id=actor.id,
                   author_role=actor.role, body=body.body, nonce=body.nonce, created_at=ticket.updated_at))
    await db.commit()
    return {"sequence": ticket.message_count, "ticket_id": str(ticket.id)}


async def set_status(db, actor, ticket_id, body):
    ticket = await get_ticket(db, actor, ticket_id, lock=True)
    if body.expected_version != ticket.version:
        raise HTTPException(409, "Tiket sudah berubah. Muat ulang sebelum mengubah status.")
    transitions = STATUS_TRANSITIONS.get(actor.role, {})
    allowed_targets = {target for targets in transitions.values() for target in targets}
    if body.status not in allowed_targets:
        raise HTTPException(403, "Anda tidak memiliki izin untuk tindakan status ini.")
    if body.status not in transitions.get(ticket.status, set()):
        raise HTTPException(409, "Tindakan tidak sesuai status tiket saat ini. Muat ulang dan tinjau alur tiket.")
    if ticket.status == "done":
        await active_limit(db, ticket.owner_id)
    before = ticket.status
    ticket.status = body.status
    ticket.version += 1
    ticket.updated_at = utc_now()
    status_event(db, ticket, actor, before)
    await db.commit()
    return ticket_data(ticket)


async def delete_ticket(db, actor, ticket_id, expected_version):
    if actor.role != "admin":
        raise HTTPException(403, "Hanya Admin dapat menghapus tiket.")
    ticket = await get_ticket(db, actor, ticket_id, lock=True)
    if ticket.version != expected_version:
        raise HTTPException(409, "Tiket sudah berubah. Muat ulang sebelum menghapus.")
    if ticket.status not in ("done", "force_closed"):
        raise HTTPException(409, "Hanya tiket Done atau Ditutup paksa yang dapat dihapus permanen.")
    for model in (Read, Event, Message):
        await db.execute(delete(model).where(model.ticket_id == ticket.id))
    await db.delete(ticket)
    await db.commit()


async def list_tickets(db, actor, page, search, status, kind, unread):
    conditions = scope(actor)
    if search:
        pattern = "%" + search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        expressions = [Ticket.title.ilike(pattern)]
        number = search.upper().removeprefix("SD-")
        if number.isascii() and number.isdecimal() and 0 < int(number) < 2**63:
            expressions.append(Ticket.number == int(number))
        if actor.role == "admin":
            expressions.append(User.email.ilike(pattern))
        conditions.append(or_(*expressions))
    if status:
        conditions.append(Ticket.status == status)
    if kind:
        conditions.append(Ticket.kind == kind)
    if unread:
        conditions.append(unread_expression(actor))
    query = select(Ticket, User, unread_expression(actor).label("unread")).join(User, User.id == Ticket.owner_id).outerjoin(Read, read_join(actor)).where(*conditions)
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar_one()
    rows = (await db.execute(query.order_by(Ticket.updated_at.desc(), Ticket.id).offset((page - 1) * 20).limit(20))).all()
    return {"items": [ticket_data(t, unseen, u if actor.role == "admin" else None) for t, u, unseen in rows],
            "total": total, "page": page, "page_size": 20}


async def unread_count(db, actor):
    return (await db.execute(select(func.count()).select_from(Ticket).outerjoin(Read, read_join(actor))
                             .where(*scope(actor), unread_expression(actor)))).scalar_one()


async def detail(db, actor, ticket_id, before):
    ticket = await get_ticket(db, actor, ticket_id)
    # Copy observed count before another request can append; never acknowledge unseen messages.
    observed = ticket.message_count
    query = select(Message).where(Message.ticket_id == ticket.id, Message.sequence <= observed)
    if before:
        query = query.where(Message.sequence < before)
    rows = (await db.execute(query.order_by(Message.sequence.desc()).limit(50))).scalars().all()
    receipt = await db.get(Read, (ticket.id, actor.id))
    latest = ticket.last_user_sequence if actor.role == "admin" else ticket.last_admin_sequence
    owner = await db.get(User, ticket.owner_id) if actor.role == "admin" else None
    events = (await db.execute(select(Event).where(Event.ticket_id == ticket.id, Event.version <= ticket.version).order_by(Event.version.desc()).limit(50))).scalars().all()
    return {"ticket": ticket_data(ticket, latest > (receipt.sequence if receipt else 0), owner),
            "messages": [{"sequence": row.sequence, "role": row.author_role, "mine": row.author_id == actor.id,
                          "body": row.body, "created_at": utc_iso(row.created_at)} for row in reversed(rows)],
            "next_before": rows[-1].sequence if rows and rows[-1].sequence > 1 else None,
            "observed_sequence": max((row.sequence for row in rows), default=0),
            "events": [{"version": e.version, "role": e.actor_role, "before": e.before_status, "after": e.after_status,
                        "created_at": utc_iso(e.created_at)} for e in reversed(events)]}
