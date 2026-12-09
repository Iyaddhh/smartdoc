"""Hapus tabel fitur AI Summary yang tidak lagi digunakan (FR-10 dihapus)."""
import importlib.util
from pathlib import Path

from alembic import op

revision = "021_remove_ai_summary"
down_revision = "020_ai_summary"
branch_labels = None
depends_on = None

# Urutan mengikuti dependency FK: tabel anak dihapus lebih dulu.
AI_TABLES = (
    "ai_provider_dispatches",
    "ai_usage_reservations",
    "ai_analysis_requests",
    "ai_usage_days",
    "document_ai_analyses",
    "document_summaries",
)


def upgrade():
    for table in AI_TABLES:
        op.execute(f"DROP TABLE IF EXISTS {table}")


def downgrade():
    # Membuat ulang struktur kosong dari definisi 020; data yang sudah dihapus tidak dipulihkan.
    spec = importlib.util.spec_from_file_location("_ai_summary_020", Path(__file__).with_name("020_ai_summary.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.upgrade()
