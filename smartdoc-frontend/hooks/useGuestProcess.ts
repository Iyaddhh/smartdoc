"use client";
import { useEffect, useRef, useState } from "react";
import { isCompletedFile } from "@/lib/success-feedback";
import { uploadRequest, UploadCancelled } from "@/lib/upload-request";
import { showToast } from "@/components/Toast";
import { useUpload } from "./useUpload";
import type { ToolId } from "@/lib/tools";

export interface GuestFile { url: string; blob: Blob; name: string; size: number; inputSize: number; passwordProtected: boolean }
const guestUncertainMessage = "Status permintaan belum pasti; prosesnya mungkin masih berjalan. Tunggu sebentar sebelum memulai lagi.";

/** Public tools answer with the finished file itself; nothing is stored in an account. */
export function useGuestProcess(tool: ToolId) {
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [file, setFile] = useState<GuestFile | null>(null);
  const upload = useUpload();
  const guard = useRef({ running: false, uncertain: false, alive: true });

  useEffect(() => {
    const current = guard.current;
    current.alive = true;
    return () => { current.alive = false; };
  }, []);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);
  useEffect(() => {
    if (!busy) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  function reset() {
    if (guard.current.running) return false;
    guard.current.uncertain = false;
    setUncertain(false); setError(null); setFile(null);
    return true;
  }

  async function start(body: FormData, options: { inputSize: number; name?: string; passwordProtected?: boolean }) {
    if (guard.current.running || guard.current.uncertain) return;
    guard.current.running = true;
    setFile(null); setError(null); setElapsed(0); setBusy(true);
    const { signal, onUploadProgress } = upload.begin();
    let outcomeUnknown = true;
    try {
      const response = await uploadRequest(`/api/guest/${tool}`, { body, signal, onProgress: onUploadProgress! });
      if (!response.ok) {
        outcomeUnknown = response.status >= 500;
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || (typeof payload?.detail === "string" ? payload.detail : "Berkas gagal diproses. Periksa pilihan Anda, lalu coba lagi."));
      }
      const blob = await response.blob();
      if (!isCompletedFile(response, blob)) throw new Error("Berkas hasil belum tersedia.");
      outcomeUnknown = false;
      if (!guard.current.alive) return;
      const original = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") || "")?.[1] || "hasil.pdf";
      const stem = options.name?.trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/\.(pdf|docx|zip|jpe?g|png|xlsx|pptx)$/i, "");
      setFile({ url: URL.createObjectURL(blob), blob, name: stem ? `${stem}.${original.split(".").pop()}` : original, size: blob.size,
        inputSize: options.inputSize, passwordProtected: Boolean(options.passwordProtected) });
    } catch (cause) {
      if (!guard.current.alive) return;
      if (cause instanceof UploadCancelled) { showToast("info", "Unggahan dibatalkan. Berkas dan pilihan Anda masih ada."); return; }
      guard.current.uncertain = outcomeUnknown;
      setUncertain(outcomeUnknown);
      setError(outcomeUnknown ? guestUncertainMessage : cause instanceof Error ? cause.message : "Permintaan belum dapat diproses.");
    } finally {
      guard.current.running = false;
      if (guard.current.alive) { upload.end(); setBusy(false); }
    }
  }
  return { busy, elapsed, error, setError, uncertain, file, upload: upload.progress, cancelUpload: upload.cancel, start, reset };
}
