"use client";
import { useState } from "react";
import type { ApiResponse, JobStatus } from "@/lib/api/types";
import { useJobPolling } from "./useJobPolling";
import { useProcessSubmission } from "./useProcessSubmission";
import { isAcceptedProcess } from "@/lib/process-request";
import { isDownloadReady } from "@/lib/success-feedback";
import { showToast } from "@/components/Toast";

interface Options {
  successMessage: string | (() => string);
  onDone?: (job: JobStatus) => void | Promise<void>;
}

/** Owns a tool's request, job, result and recovery lifecycle. Feature options stay in the page. */
export function useToolProcess(options: Options) {
  const [jobId, setJobId] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submission = useProcessSubmission();
  const polling = useJobPolling(jobId, {
    onDone(job) {
      showToast("success", typeof options.successMessage === "function" ? options.successMessage() : options.successMessage, "Proses Selesai");
      void options.onDone?.(job);
    },
    onFailed(job) { showToast("error", job.error || "Proses dokumen gagal.", "Pemrosesan Terkendala"); },
  });
  const activeJob = Boolean(jobId && (polling.job?.id !== jobId || !["done", "failed"].includes(polling.job.status)));
  const doneJob = isDownloadReady(polling.job) && polling.job?.id === jobId ? polling.job : null;

  function reset() {
    if (loading || activeJob) return false;
    submission.reset(); setJobId(null); setDocumentId(null); setError(null);
    return true;
  }

  async function start<T>(request: () => Promise<ApiResponse<T>>, fallback = "Proses belum dapat dimulai.") {
    if (!submission.begin(jobId, polling.job)) return null;
    setLoading(true); setJobId(null); setDocumentId(null); setError(null);
    try {
      const response = await request();
      if (!isAcceptedProcess(response)) {
        const message = submission.failure(response, fallback);
        setError(message); showToast("error", message, "Pemrosesan Terkendala");
        return null;
      }
      submission.accepted(response.data.job_id);
      setJobId(response.data.job_id); setDocumentId(response.data.document_id);
      return response.data;
    } catch {
      const message = submission.failure({ success: false, data: null, message: fallback, error: null, outcomeUnknown: true }, fallback);
      setError(message); showToast("error", message, "Pemrosesan Terkendala");
      return null;
    } finally { submission.finish(); setLoading(false); }
  }

  return {
    ...polling, jobId, documentId, doneJob, loading, error, setError,
    pollError: polling.error, uncertain: submission.uncertain, activeJob, reset, start
  };
}
