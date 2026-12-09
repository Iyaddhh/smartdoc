"use client";
import { useRef, useState } from "react";
import type { ApiResponse, JobStatus } from "@/lib/api/types";
import { isUncertainProcess, uncertainProcessMessage } from "@/lib/process-request";

export function useProcessSubmission() {
  const submitting = useRef(false);
  const uncertainRequest = useRef(false);
  const acceptedJob = useRef<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  return {
    uncertain,
    begin(jobId: string | null, job: JobStatus | null) {
      const terminal = job?.status === "failed" || job?.status === "done";
      if (submitting.current || uncertainRequest.current
        || (acceptedJob.current && (job?.id !== acceptedJob.current || !terminal))
        || (jobId && (job?.id !== jobId || !terminal))) return false;
      submitting.current = true;
      return true;
    },
    accepted(jobId: string) { acceptedJob.current = jobId; },
    finish() { submitting.current = false; },
    failure(response: ApiResponse<unknown>, fallback: string) {
      if (isUncertainProcess(response)) { uncertainRequest.current = true; setUncertain(true); return uncertainProcessMessage; }
      return response.error || response.message || fallback;
    },
    reset() { if (!submitting.current) { uncertainRequest.current = false; acceptedJob.current = null; setUncertain(false); } },
  };
}
