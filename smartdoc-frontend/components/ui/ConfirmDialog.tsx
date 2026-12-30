"use client";

import { useId, type ReactNode } from "react";
import Modal from "./Modal";
import { ErrorText } from "./Notice";

/** Replaces window.confirm. Cancel receives focus first so a destructive action is never the default. */
export default function ConfirmDialog({ open, title, children, confirmLabel, busyLabel = "Memproses…", danger = false, busy = false, error, onConfirm, onClose }: {
  open: boolean; title: string; children: ReactNode; confirmLabel: string; busyLabel?: string; danger?: boolean; busy?: boolean; error?: string;
  onConfirm: () => void; onClose: () => void;
}) {
  const id = useId();
  return <Modal open={open} onClose={busy ? undefined : onClose} aria-labelledby={id} aria-describedby={`${id}-text`}>
    <div className="dialog" aria-busy={busy}>
      <h2 id={id}>{title}</h2>
      <div id={`${id}-text`} className="stack stack--sm muted">{children}</div>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="dialog__actions">
        <button type="button" className="btn btn--soft" data-modal-autofocus disabled={busy} onClick={onClose}>Batal</button>
        <button type="button" className={`btn${danger ? " btn--danger" : ""}`} disabled={busy} aria-busy={busy} onClick={onConfirm}>{busy ? <><span className="spinner" aria-hidden="true" />{busyLabel}</> : confirmLabel}</button>
      </div>
    </div>
  </Modal>;
}
