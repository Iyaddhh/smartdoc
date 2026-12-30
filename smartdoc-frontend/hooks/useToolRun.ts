"use client";
import { useEffect, useState } from "react";
import { fileExtension } from "@/components/ui/FileSheet";
import { getDocument } from "@/lib/api/documents";
import type { ApiResponse, DocumentItem } from "@/lib/api/types";
import { processingProgress } from "@/lib/processing-progress";
import { findTool, type ToolId } from "@/lib/tools";
import type { UploadOptions, UploadProgress } from "@/lib/upload-request";
import { useGuestProcess } from "./useGuestProcess";
import { useToolProcess } from "./useToolProcess";

export interface ToolResult {
  name: string; size: number; inputSize: number;
  /** Extension of the stored file; a display name may have none. */
  format: string; passwordProtected: boolean;
  /** Account results are stored temporarily; guest results live only in this browser tab. */
  documentId: string | null; expiresAt: string | null; blob: Blob | null; url: string | null;
}
export interface ToolRequest {
  /** source names the input; guests get a result name based on it when they type none. */
  source: string; inputSize: number; name?: string; passwordProtected?: boolean;
  guest: () => FormData; account: (upload: UploadOptions) => Promise<ApiResponse<unknown>>;
}
export interface ToolRun {
  guest: boolean; running: boolean; locked: boolean;
  upload: UploadProgress | null; cancelUpload: () => void;
  progress: number | null; message: string; elapsed: number;
  /** failed is a confirmed failure; lost and uncertain mean the outcome is not known. */
  error: string | null; failed: boolean; lost: boolean; uncertain: boolean;
  result: ToolResult | null;
  start: (request: ToolRequest) => Promise<void>; retryStatus: () => void; reset: () => boolean;
}

/** Both delivery paths behind one interface, so every tool has one screen. */
export function useToolRun(tool: ToolId, guest: boolean): ToolRun {
  const direct = useGuestProcess(tool);
  const job = useToolProcess();
  const [last, setLast] = useState({ inputSize: 0, passwordProtected: false });
  const [stored, setStored] = useState<DocumentItem | null>(null);
  const documentId = job.doneJob ? job.documentId : null;

  useEffect(() => {
    if (!documentId) return;
    let active = true;
    void getDocument(documentId).then((response) => { if (active && response.success) setStored(response.data); });
    return () => { active = false; };
  }, [documentId]);

  if (guest) {
    const { file } = direct;
    return {
      guest, running: direct.busy, locked: direct.busy || direct.uncertain, upload: direct.upload, cancelUpload: direct.cancelUpload,
      progress: null, message: "Dokumen sedang diproses.", elapsed: direct.elapsed,
      error: direct.error, failed: Boolean(direct.error) && !direct.uncertain, lost: false, uncertain: direct.uncertain,
      result: file && { name: file.name, format: fileExtension(file.name), size: file.size, inputSize: file.inputSize, passwordProtected: file.passwordProtected, documentId: null, expiresAt: null, blob: file.blob, url: file.url },
      start: async (request) => { await direct.start(request.guest(), { ...request, name: request.name?.trim() || `${request.source.replace(/\.[a-z0-9]+$/i, "")} - ${findTool(tool).name.toLowerCase()}` }); }, retryStatus: () => {}, reset: direct.reset,
    };
  }

  const failed = job.job?.status === "failed";
  const lost = Boolean(job.pollError && job.jobId && !failed);
  const view = processingProgress(job.jobId ? job.job : null, job.isPolling);
  const details = stored?.id === documentId ? stored : null;
  return {
    guest, running: job.loading || job.isPolling, locked: job.loading || job.activeJob || job.uncertain,
    upload: job.upload, cancelUpload: job.cancelUpload, progress: view.progress, message: view.message, elapsed: job.elapsedSeconds,
    error: failed ? job.job?.error || "Dokumen tidak dapat diproses." : lost ? job.pollError : job.error,
    failed, lost, uncertain: job.uncertain,
    result: job.doneJob && documentId ? {
      name: details?.custom_name || details?.output_file || "Hasil", format: fileExtension(details?.output_file || details?.custom_name), size: job.doneJob.output_size || 0, inputSize: last.inputSize || job.doneJob.original_size || 0,
      passwordProtected: last.passwordProtected, documentId, expiresAt: details?.expires_at ?? job.doneJob.expires_at ?? null, blob: null, url: null,
    } : null,
    start: async (request) => {
      setLast({ inputSize: request.inputSize, passwordProtected: Boolean(request.passwordProtected) });
      setStored(null);
      await job.start(request.account);
    },
    retryStatus: job.retry, reset: job.reset,
  };
}
