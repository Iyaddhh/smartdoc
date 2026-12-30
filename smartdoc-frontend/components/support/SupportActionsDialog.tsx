"use client";
import { useEffect, useId, useRef } from "react";
import { CircleX, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { ErrorText } from "@/components/ui/Notice";
import type { Ticket } from "@/lib/api/support";
import { supportAdminAction } from "@/lib/support-workflow";

export type SupportActionStep = "menu" | "force_close" | "delete" | null;
type Props = {
  ticket: Pick<Ticket,"number"|"status">;
  step: SupportActionStep;
  onSelect: (step: SupportActionStep) => void;
  onClose: () => void;
  onConfirm: () => void;
  onReload?: () => void;
  busy: boolean;
  disabled: boolean;
  error: string;
  conflict: boolean;
};

export default function SupportActionsDialog({ticket,step,onSelect,onClose,onConfirm,onReload,busy,disabled,error,conflict}:Props) {
  const id=useId(),cancel=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(step&&step!=="menu")cancel.current?.focus();},[step]);
  const action=supportAdminAction(ticket.status);
  const removing = step === "delete";
  return <Modal open={step !== null} onClose={busy ? undefined : onClose} aria-labelledby={id} aria-describedby={`${id}-text`}>
    <div className="dialog" aria-busy={busy}>
      <h2 id={id}>{step === "menu" ? `Tiket ${ticket.number}` : removing ? `Hapus permanen ${ticket.number}?` : `Tutup paksa ${ticket.number}?`}</h2>
      <p id={`${id}-text`} className="muted">{step === "menu" ? "Pilih tindakan untuk tiket ini." : removing ? "Tiket dan semua pesannya dihapus, dan tidak bisa dikembalikan." : "Percakapan ditutup tanpa persetujuan pelapor, dan tidak bisa dibuka lagi."}</p>
      <ErrorText>{error}</ErrorText>
      {conflict && <p className="hint">{onReload ? "Perbarui daftar tiket sebelum melanjutkan." : "Tutup dialog ini, lalu muat ulang tiketnya."}</p>}
      <div className="dialog__actions">
        {conflict && onReload && <button type="button" className="btn btn--soft" disabled={busy} onClick={onReload}>Perbarui daftar</button>}
        <button type="button" ref={cancel} data-modal-autofocus className="btn btn--soft" disabled={busy} onClick={onClose}>Batal</button>
        {step === "menu" ? <button type="button" className="btn btn--danger" disabled={busy || disabled} onClick={() => onSelect(action)}>{action === "delete" ? <Trash2 size={18} aria-hidden="true" /> : <CircleX size={18} aria-hidden="true" />}{action === "delete" ? "Hapus permanen" : "Tutup paksa"}</button>
          : <button type="button" className="btn btn--danger" disabled={busy || disabled || conflict} aria-busy={busy} onClick={onConfirm}>{busy ? "Memproses…" : removing ? "Ya, hapus permanen" : "Ya, tutup paksa"}</button>}
      </div>
    </div>
  </Modal>;
}
