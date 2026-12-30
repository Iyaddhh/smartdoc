"use client";
import { useEffect, useState } from "react";
import { getDocument } from "@/lib/api/documents";
import type { DocumentItem } from "@/lib/api/types";

export type SourceState = { status: "loading" } | { status: "ready"; document: DocumentItem } | { status: "error"; message: string };

/** Loads an owned temporary result used as chained input (FR-11). */
export function useSourceResult(sourceId: string | null): [SourceState, () => void] {
  const [loaded, setLoaded] = useState<{ key: string; state: SourceState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${sourceId}:${attempt}`;
  useEffect(() => {
    if (!sourceId) return;
    let active = true;
    void getDocument(sourceId).then((response) => {
      if (!active) return;
      const state: SourceState = response.success && response.data?.download_available
        ? { status: "ready", document: response.data }
        : { status: "error", message: response.success
          ? "Hasil sumber sudah tidak tersedia. Pilih berkas lain, atau proses ulang."
          : response.message || "Hasil sumber tidak dapat dimuat." };
      setLoaded({ key, state });
    });
    return () => { active = false; };
  }, [sourceId, attempt, key]);
  return [loaded?.key === key ? loaded.state : { status: "loading" }, () => setAttempt((value) => value + 1)];
}
