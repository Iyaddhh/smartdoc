export interface PageResult<T> { items: T[]; total: number; page: number; page_size: number }
export interface Account { id: string; email: string; role: "user" | "admin"; is_active: boolean; email_verified: boolean }
export type AccountGroup = "inactive" | "unverified";
/** `display_name`, `created_at` and `counts` are missing when the server is older than this page. */
export interface AccountRow extends Account { display_name?: string | null; created_at?: string }
export interface AccountPage extends PageResult<AccountRow> { counts?: Record<AccountGroup | "all", number> }
export interface AccountDetail extends Account { display_name: string; created_at: string; onboarding_complete: boolean }
export type AccountState = Pick<Account, "is_active">;
export interface AccountUpdate extends AccountState { expected: AccountState }
export interface AdminProcess { id: string; feature: string; status: string; progress: number; created_at: string; duration_seconds: number | null; error_code: "PROCESS_FAILED" | null }
export interface AuditState { is_active?: boolean; storage_quota_mb?: number; active_sessions?: number }
export interface AuditFilters { since: string; until: string; actor_id: string; target_id: string; action: string; outcome: string }
export interface AdminAudit { id: string; actor_id: string | null; target_id: string | null; action: string; is_active: boolean | null; storage_quota_mb: number | null; created_at: string; outcome: "success" | "failure"; code: string | null; request_id: string | null; before: AuditState | null; after: AuditState | null }
export interface ServiceHealth { backend: boolean; database: boolean; checked_at: string; storage: { available: boolean; writable: boolean; free_bytes: number | null; total_bytes: number | null; low_space: boolean | null }; engines: { libreoffice: boolean; pdf_renderer: boolean; ghostscript: boolean; pngquant: boolean } }
export interface ServiceSettings { limits: { pdf_mb: number; office_mb: number; pptx_mb: number; image_mb: number; batch_mb: number; max_files: number; max_pages: number; image_edge_px: number; timeout_seconds: number; process_rate: string; guest_pdf_mb: number; guest_office_mb: number; guest_pptx_mb: number; guest_image_mb: number; guest_batch_mb: number; history_quota_mb: number }; privacy: { admin_document_access: false; guest_document_history: false; raw_job_errors_exposed: false }; editable: false }

export interface AnalyticsMetrics { process_total:number; process_succeeded:number; process_failed:number; registrations:number; tickets_created:number; ticket_completed:number; ticket_force_closed:number }
export interface AdminAnalytics { period:{from:string;to:string;days:number;timezone:"UTC"};channel:"all"|"workspace"|"guest";totals:AnalyticsMetrics;series:(AnalyticsMetrics&{date:string})[];tools:{feature:string;total:number;done:number;failed:number}[];current:{users:number;active_jobs:number;tickets:Record<string,number>};coverage:{guest_since:string|null;guest_best_effort:boolean;workspace_backfill:string};checked_at:string }
