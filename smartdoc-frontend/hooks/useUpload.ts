"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UploadOptions, UploadProgress } from "@/lib/upload-request";

/** Upload progress and cancellation for one request at a time. */
export function useUpload() {
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const begin = useCallback((): UploadOptions => {
    controller.current = new AbortController();
    setProgress({ loaded: 0, total: 0 });
    return { signal: controller.current.signal, onUploadProgress: setProgress };
  }, []);
  const end = useCallback(() => { controller.current = null; setProgress(null); }, []);
  const sending = Boolean(progress && (progress.total === 0 || progress.loaded < progress.total));
  const cancel = useCallback(() => controller.current?.abort(), []);
  return { progress: sending ? progress : null, begin, end, cancel };
}
