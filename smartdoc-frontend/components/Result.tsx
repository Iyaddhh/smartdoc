"use client";

import { useEffect, useState } from "react";
import ResultDialog from "@/components/ui/ResultDialog";
import type { ApiResponse } from "@/lib/api/types";
import { mutationFailure } from "@/lib/success-feedback";

export interface ActionResult {
  kind: "done" | "failed" | "wait" | "mail"; title: string; message: string;
  /** Replaces the plain close button; it also runs when the dialog is dismissed only if `always` is set. */
  action?: { label: string; run: () => void; always?: boolean };
}
let show: ((result: ActionResult) => void) | null = null;

/** Tells the outcome of an action in a dialog. It lives above the pages, so it survives a move to another page. */
export function showResult(result: ActionResult) { show?.(result); }
export const showSuccess = (message: string, title = "Berhasil") => showResult({ kind: "done", title, message });
export const showFailure = (message: string, title = "Belum berhasil") => showResult({ kind: "failed", title, message });
/** A change that did not complete. An unknown outcome is never announced as a failure. */
export function showUnfinished(response: ApiResponse<unknown>, title: string, unknown?: string) {
  if (response.outcomeUnknown || response.httpStatus === 202) showResult({ kind: "wait", title: "Hasilnya belum pasti", message: (response.outcomeUnknown && unknown) || mutationFailure(response) });
  else showFailure(mutationFailure(response), title);
}

export default function ResultHost() {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = (next) => { setResult(next); setOpen(true); };
    return () => { show = null; };
  }, []);
  if (!result) return null;
  const { action } = result;
  return <ResultDialog open={open} kind={result.kind} title={result.title} onClose={() => { setOpen(false); if (action?.always) action.run(); }}
    actions={<button type="button" className="btn" data-modal-autofocus onClick={() => { setOpen(false); action?.run(); }}>{action?.label ?? "Oke"}</button>}>
    <p>{result.message}</p>
  </ResultDialog>;
}
