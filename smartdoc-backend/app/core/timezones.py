"""Zona waktu workspace tetap; Asia/Jakarta memakai UTC+07:00 tanpa DST."""
from datetime import timezone, timedelta

WORKSPACE_TIMEZONES = {
    "Asia/Jakarta": timezone(timedelta(hours=7)),
}
