import { apiFetch } from "./client";
import type { AdminAnalytics, AccountGroup, AccountPage, AccountDetail, AccountUpdate, AdminAudit, AuditFilters, AdminProcess, PageResult, ServiceHealth, ServiceSettings } from "./admin-types";

export const listAccounts = (search: string, group: AccountGroup | "", page: number) => apiFetch<AccountPage>(`/api/admin/users?${new URLSearchParams({ search, group, page: String(page) })}`);
export const getAccount = (id: string) => apiFetch<AccountDetail>(`/api/admin/users/${encodeURIComponent(id)}`);
export const listAdminAudit = (page: number, filters?: AuditFilters) => {
  const params = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters || {})) if (value) params.set(key, value);
  return apiFetch<PageResult<AdminAudit>>(`/api/admin/audit?${params}`);
};
export const listAdminProcesses = (feature: string, status: string, page: number, period: "24h" | "7d" | "all" = "24h") => apiFetch<PageResult<AdminProcess>>(`/api/admin/jobs?${new URLSearchParams({ feature, status, page: String(page), period })}`);
export const getServiceHealth = () => apiFetch<ServiceHealth>("/api/admin/health");
export const getServiceSettings = () => apiFetch<ServiceSettings>("/api/admin/settings");
export const updateAccount = (id: string, body: AccountUpdate) => apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const revokeAccountSessions = (id: string) => apiFetch(`/api/admin/users/${id}/revoke-sessions`, { method: "POST" });

export const getAdminAnalytics = (days=30,channel="all") => apiFetch<AdminAnalytics>(`/api/admin/analytics?${new URLSearchParams({days:String(days),channel})}`);
