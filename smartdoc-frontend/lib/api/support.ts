import { apiFetch } from "./client";
export type SupportStatus = "todo" | "in_progress" | "in_review" | "done" | "force_closed";
export type SupportKind = "issue" | "question" | "feedback";
export interface Ticket { id: string; number: string; title: string; kind: SupportKind; status: SupportStatus; version: number; message_count: number; unread: boolean; created_at: string; updated_at: string; owner?: { id: string; name: string; email: string } }
export interface SupportMessage { sequence: number; role: "user" | "admin"; mine: boolean; body: string; created_at: string }
export interface SupportDetail { ticket: Ticket; messages: SupportMessage[]; next_before: number | null; observed_sequence: number; events: { version: number; role: "user" | "admin"; before: SupportStatus | null; after: SupportStatus; created_at: string }[] }
export interface TicketPage { items: Ticket[]; total: number; page: number; page_size: number }
export interface SupportFilters { search: string; status: string; kind: string; unread: boolean }
export interface TicketInput { title: string; kind: SupportKind; body: string; nonce: string }
export const supportPath = (admin: boolean) => admin ? "/api/admin/support" : "/api/support";
export const supportHref = (admin: boolean) => admin ? "/administration/support" : "/bantuan";
const resource = (admin: boolean, id: string) => `${supportPath(admin)}/${encodeURIComponent(id)}`;
const json = (method: string, body: unknown) => ({ method, headers: {"Content-Type":"application/json"}, body: JSON.stringify(body) });
export const listSupport = (admin: boolean, page: number, filters: SupportFilters) => apiFetch<TicketPage>(`${supportPath(admin)}?${new URLSearchParams({ page: String(page), ...filters, unread: String(filters.unread) })}`);
export const getSupport = (admin: boolean, id: string, before: number | null = null) => apiFetch<SupportDetail>(`${resource(admin, id)}${before ? `?before=${before}` : ""}`);
export const createSupport = (body: TicketInput) => apiFetch<Ticket>(supportPath(false), json("POST", body));
export const replySupport = (admin: boolean, id: string, body: { body: string; nonce: string }) => apiFetch<{ sequence: number; ticket_id: string }>(`${resource(admin,id)}/messages`, json("POST",body));
export const updateSupportStatus = (admin: boolean, id: string, status: SupportStatus, version: number) => apiFetch<Ticket>(`${resource(admin,id)}/status`,json("PATCH",{status,expected_version:version}));
export const readSupport = (admin: boolean, id: string, sequence: number) => apiFetch<null>(`${resource(admin,id)}/read`,json("POST",{sequence}));
export const unreadSupport = (admin: boolean) => apiFetch<{count:number}>(`${supportPath(admin)}/unread`);
export const deleteSupport = (id: string, version: number) => apiFetch<null>(resource(true,id),json("DELETE",{expected_version:version}));
