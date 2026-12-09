"""Fondasi AI Summary; rollback hanya untuk tabel kosong."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "020_ai_summary"
down_revision = "019_fixed_timezone"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('document_summaries',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('document_id', sa.UUID(), nullable=False),
        sa.Column('source_version', sa.UUID(), nullable=False),
        sa.Column('source_sha256', sa.String(length=64), nullable=False),
        sa.Column('lang', sa.String(length=2), nullable=False),
        sa.Column('payload', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('mode', sa.String(length=20), nullable=False),
        sa.Column('routing_version', sa.String(length=32), nullable=False),
        sa.Column('generation_credit_cost', sa.Integer(), nullable=False),
        sa.Column('extracted_char_count', sa.Integer(), nullable=False),
        sa.Column('extracted_page_count', sa.Integer(), nullable=False),
        sa.Column('selected_pages', postgresql.JSONB(none_as_null=True, astext_type=sa.Text()), nullable=True),
        sa.Column('selected_char_count', sa.Integer(), nullable=False),
        sa.Column('model_id', sa.String(length=100), nullable=False),
        sa.Column('prompt_version', sa.String(length=32), nullable=False),
        sa.Column('schema_version', sa.String(length=32), nullable=False),
        sa.Column('generated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("(mode = 'deep_full_scan' AND generation_credit_cost = 3) OR (mode = 'quick_scan' AND generation_credit_cost = 1)", name='ck_ai_summary_cost'),
        sa.CheckConstraint("(mode = 'deep_full_scan' AND selected_pages IS NULL AND selected_char_count = extracted_char_count) OR (mode = 'quick_scan' AND CASE WHEN jsonb_typeof(selected_pages) = 'array' THEN jsonb_array_length(selected_pages) BETWEEN 1 AND 5 ELSE false END)", name='ck_ai_summary_selection'),
        sa.CheckConstraint("jsonb_typeof(payload) = 'object'", name='ck_ai_summary_payload'),
        sa.CheckConstraint("lang IN ('id', 'en')", name='ck_ai_summary_lang'),
        sa.CheckConstraint("source_sha256 ~ '^[0-9a-f]{64}$'", name='ck_ai_summary_hash'),
        sa.CheckConstraint('extracted_char_count > 0 AND extracted_page_count > 0 AND selected_char_count > 0 AND selected_char_count <= extracted_char_count', name='ck_ai_summary_counts'),
        sa.CheckConstraint('length(trim(routing_version)) > 0 AND length(trim(model_id)) > 0 AND length(trim(prompt_version)) > 0 AND length(trim(schema_version)) > 0', name='ck_ai_summary_versions'),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('document_id', 'source_version', 'lang', name='uq_ai_summary_source_lang')
    )
    op.create_table('document_ai_analyses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('document_id', sa.UUID(), nullable=False),
        sa.Column('source_version', sa.UUID(), nullable=False),
        sa.Column('source_sha256', sa.String(length=64), nullable=True),
        sa.Column('lang', sa.String(length=2), nullable=False),
        sa.Column('status', sa.String(length=12), server_default='pending', nullable=False),
        sa.Column('stage', sa.String(length=12), server_default='queued', nullable=True),
        sa.Column('mode', sa.String(length=20), nullable=True),
        sa.Column('credit_cost', sa.Integer(), nullable=True),
        sa.Column('routing_version', sa.String(length=32), nullable=True),
        sa.Column('extracted_char_count', sa.Integer(), nullable=True),
        sa.Column('extracted_page_count', sa.Integer(), nullable=True),
        sa.Column('selected_pages', postgresql.JSONB(none_as_null=True, astext_type=sa.Text()), nullable=True),
        sa.Column('selected_char_count', sa.Integer(), nullable=True),
        sa.Column('error_code', sa.String(length=64), nullable=True),
        sa.Column('input_tokens', sa.Integer(), nullable=True),
        sa.Column('output_tokens', sa.Integer(), nullable=True),
        sa.Column('provider_started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('started_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('finished_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("(mode IS NULL AND credit_cost IS NULL) OR (mode IS NOT NULL AND credit_cost IS NOT NULL AND ((mode = 'deep_full_scan' AND credit_cost = 3) OR (mode = 'quick_scan' AND credit_cost = 1)))", name='ck_ai_analysis_cost'),
        sa.CheckConstraint("(status IN ('pending', 'processing') AND stage IS NOT NULL AND finished_at IS NULL AND error_code IS NULL) OR (status = 'succeeded' AND stage IS NULL AND finished_at IS NOT NULL AND error_code IS NULL AND mode IS NOT NULL) OR (status = 'failed' AND stage IS NULL AND finished_at IS NOT NULL AND error_code IS NOT NULL)", name='ck_ai_analysis_lifecycle'),
        sa.CheckConstraint("error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'", name='ck_ai_analysis_error_code'),
        sa.CheckConstraint("lang IN ('id', 'en')", name='ck_ai_analysis_lang'),
        sa.CheckConstraint("selected_pages IS NULL OR CASE WHEN jsonb_typeof(selected_pages) = 'array' THEN jsonb_array_length(selected_pages) BETWEEN 1 AND 5 ELSE false END", name='ck_ai_analysis_selection'),
        sa.CheckConstraint("source_sha256 ~ '^[0-9a-f]{64}$'", name='ck_ai_analysis_hash'),
        sa.CheckConstraint("stage IN ('queued', 'extracting', 'routing', 'generating', 'saving')", name='ck_ai_analysis_stage'),
        sa.CheckConstraint("status IN ('pending', 'processing', 'succeeded', 'failed')", name='ck_ai_analysis_status'),
        sa.CheckConstraint('extracted_char_count >= 0 AND extracted_page_count >= 0 AND selected_char_count >= 0 AND selected_char_count <= extracted_char_count AND input_tokens >= 0 AND output_tokens >= 0', name='ck_ai_analysis_counts'),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_ai_analysis_document_lang_created', 'document_ai_analyses', ['document_id', 'lang', 'created_at'], unique=False)
    op.create_index('ix_ai_analysis_status_created', 'document_ai_analyses', ['status', 'created_at'], unique=False)
    op.create_index('ix_ai_analysis_user_status', 'document_ai_analyses', ['user_id', 'status'], unique=False)
    op.create_index('uq_ai_analysis_active_source_lang', 'document_ai_analyses', ['document_id', 'source_version', 'lang'], unique=True, postgresql_where=sa.text("status IN ('pending', 'processing')"))
    op.create_table('ai_usage_days',
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('quota_date', sa.Date(), nullable=False),
        sa.Column('daily_credit_limit', sa.Integer(), server_default='10', nullable=False),
        sa.Column('reserved_credits', sa.Integer(), server_default='0', nullable=False),
        sa.Column('spent_credits', sa.Integer(), server_default='0', nullable=False),
        sa.CheckConstraint('daily_credit_limit > 0 AND reserved_credits >= 0 AND spent_credits >= 0 AND reserved_credits <= daily_credit_limit - spent_credits', name='ck_ai_usage_balance'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('user_id', 'quota_date')
    )
    op.create_index('ix_ai_usage_date', 'ai_usage_days', ['quota_date'], unique=False)
    op.create_table('ai_analysis_requests',
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('request_id', sa.UUID(), nullable=False),
        sa.Column('document_id', sa.UUID(), nullable=False),
        sa.Column('source_version', sa.UUID(), nullable=False),
        sa.Column('lang', sa.String(length=2), nullable=False),
        sa.Column('payload_fingerprint', sa.String(length=64), nullable=False),
        sa.Column('analysis_id', sa.UUID(), nullable=True),
        sa.Column('summary_id', sa.UUID(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("lang IN ('id', 'en')", name='ck_ai_request_lang'),
        sa.CheckConstraint("payload_fingerprint ~ '^[0-9a-f]{64}$'", name='ck_ai_request_fingerprint'),
        sa.CheckConstraint('(analysis_id IS NOT NULL AND summary_id IS NULL) OR (analysis_id IS NULL AND summary_id IS NOT NULL)', name='ck_ai_request_target'),
        sa.ForeignKeyConstraint(['analysis_id'], ['document_ai_analyses.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['document_id'], ['documents.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['summary_id'], ['document_summaries.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('user_id', 'request_id')
    )
    op.create_index('ix_ai_request_analysis', 'ai_analysis_requests', ['analysis_id'], unique=False)
    op.create_index('ix_ai_request_document', 'ai_analysis_requests', ['document_id'], unique=False)
    op.create_index('ix_ai_request_summary', 'ai_analysis_requests', ['summary_id'], unique=False)
    op.create_table('ai_usage_reservations',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('analysis_id', sa.UUID(), nullable=True),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('quota_date', sa.Date(), nullable=False),
        sa.Column('mode', sa.String(length=20), nullable=False),
        sa.Column('credit_cost', sa.Integer(), nullable=False),
        sa.Column('state', sa.String(length=12), server_default='reserved', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('finalized_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("(mode = 'deep_full_scan' AND credit_cost = 3) OR (mode = 'quick_scan' AND credit_cost = 1)", name='ck_ai_reservation_cost'),
        sa.CheckConstraint("(state = 'reserved' AND analysis_id IS NOT NULL AND finalized_at IS NULL) OR (state IN ('committed', 'released') AND finalized_at IS NOT NULL)", name='ck_ai_reservation_lifecycle'),
        sa.CheckConstraint("state IN ('reserved', 'committed', 'released')", name='ck_ai_reservation_state'),
        sa.ForeignKeyConstraint(['analysis_id'], ['document_ai_analyses.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['user_id', 'quota_date'], ['ai_usage_days.user_id', 'ai_usage_days.quota_date'], name='fk_ai_reservation_day', ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('analysis_id', name='uq_ai_reservation_analysis')
    )
    op.create_index('ix_ai_reservation_day_state', 'ai_usage_reservations', ['user_id', 'quota_date', 'state'], unique=False)
    op.create_table('ai_provider_dispatches',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('analysis_id', sa.UUID(), nullable=True),
        sa.Column('budget_date', sa.Date(), nullable=False),
        sa.Column('operation', sa.String(length=16), nullable=False),
        sa.Column('dispatched_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("operation IN ('count_tokens', 'generate')", name='ck_ai_dispatch_operation'),
        sa.ForeignKeyConstraint(['analysis_id'], ['document_ai_analyses.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_ai_dispatch_analysis', 'ai_provider_dispatches', ['analysis_id'], unique=False)
    op.create_index('ix_ai_dispatch_budget_date', 'ai_provider_dispatches', ['budget_date'], unique=False)


def downgrade():
    # DDL lock menutup race antara pemeriksaan kosong dan DROP TABLE.
    op.execute("LOCK TABLE document_summaries, document_ai_analyses, ai_usage_days, ai_analysis_requests, ai_usage_reservations, ai_provider_dispatches IN ACCESS EXCLUSIVE MODE")
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM document_summaries UNION ALL SELECT 1 FROM document_ai_analyses UNION ALL SELECT 1 FROM ai_usage_days UNION ALL SELECT 1 FROM ai_analysis_requests UNION ALL SELECT 1 FROM ai_usage_reservations UNION ALL SELECT 1 FROM ai_provider_dispatches) THEN
                RAISE EXCEPTION 'Rollback AI Summary ditolak: tabel masih berisi data.';
            END IF;
        END $$;
    """)
    op.drop_table("ai_provider_dispatches")
    op.drop_table("ai_usage_reservations")
    op.drop_table("ai_analysis_requests")
    op.drop_table("ai_usage_days")
    op.drop_table("document_ai_analyses")
    op.drop_table("document_summaries")
