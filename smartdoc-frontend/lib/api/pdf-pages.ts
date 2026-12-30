import { apiFetch } from "./client";
import type { DocumentInfo } from "./types";
import type { PdfPageTool } from "@/lib/tools";
import type { UploadOptions } from "../upload-request";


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

export function processPdfPages(tool: PdfPageTool, body: FormData, upload?: UploadOptions) {
  return apiFetch<{ job_id: string; document_id: string }>(`/api/${tool}/process`, { method: "POST", body, ...upload });
}
