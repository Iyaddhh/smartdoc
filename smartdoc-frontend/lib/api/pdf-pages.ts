import { apiFetch } from "./client";
import type { DocumentInfo } from "./types";

export type PdfPageTool = "organizer" | "page_numbers";
export const pdfToolPath = (tool: PdfPageTool) => tool === "organizer" ? "/organizer" : "/page-numbers";

/** A File uploads a new PDF; a string is an owned temporary result id (FR-11 chaining). */
export function pdfSource(input: File | string) {
  const body = new FormData();
  if (typeof input === "string") body.set("source_result_id", input);
  else body.set("file", input);
  return body;
}

export function getPdfPageInfo(tool: PdfPageTool, input: File | string) {
  return apiFetch<DocumentInfo>(`/api/${tool}/info`, { method: "POST", body: pdfSource(input) });
}

export function processPdfPages(tool: PdfPageTool, body: FormData) {
  return apiFetch<{ job_id: string; document_id: string }>(`/api/${tool}/process`, { method: "POST", body });
}
