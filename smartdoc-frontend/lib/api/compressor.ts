import { apiFetch } from "./client";
import type { UploadOptions } from "../upload-request";
import type { ApiResponse } from "./types";

export async function compressFile(file: File | null, sourceResultId?: string | null, upload?: UploadOptions): Promise<ApiResponse<{ job_id: string; document_id: string; original_filename: string; original_size: number }>> {
  const form = new FormData();
  if (sourceResultId) form.append("source_result_id", sourceResultId);
  else if (file) form.append("file", file);
  return apiFetch("/api/compressor/process", { method: "POST", body: form, ...upload });
}
