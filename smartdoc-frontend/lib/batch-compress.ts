/** FR-11 MVP batch compression helpers (pure; covered by unit tests). */
export const MAX_BATCH_FILES = 10;

export type BatchStatus = "waiting" | "processing" | "done" | "failed";
export interface BatchItem {
  id: string;
  file: File;
  status: BatchStatus;
  message?: string;
  documentId?: string;
  outputSize?: number | null;
  progress?: number | null;
}

export function batchSummary(items: Pick<BatchItem, "status">[]) {
  const summary = { waiting: 0, processing: 0, done: 0, failed: 0 };
  for (const item of items) summary[item.status] += 1;
  return summary;
}

/** Poll quickly at first, then back off to at most 3 seconds between job reads. */
export function pollDelay(attempt: number): number {
  return Math.min(3000, 1000 + Math.max(0, attempt) * 250);
}
