from datetime import datetime, timezone


def utc_iso(value: datetime | None) -> str | None:
    """Serialize database UTC and aware timestamps with an explicit UTC designator."""
    if value is None:
        return None
    aware = value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)
    return aware.isoformat().replace("+00:00", "Z")


def utc_now() -> datetime:
    """
    Return current UTC datetime as a naive datetime (without tzinfo).
    This is required for PostgreSQL TIMESTAMP WITHOUT TIME ZONE columns
    when using asyncpg, avoiding 'can't subtract offset-naive and offset-aware datetimes' errors.
    """
    return datetime.now(timezone.utc).replace(tzinfo=None)
