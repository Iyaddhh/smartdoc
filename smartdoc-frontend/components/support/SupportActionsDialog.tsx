"use client";
import { useEffect, useId, useRef } from "react";
import { CircleX, Trash2 } from "lucide-react";
import Link from "next/link";
import Modal from "@/components/ui/Modal";
import { supportHref, type Ticket } from "@/lib/api/support";
import { supportAdminAction } from "@/lib/support-workflow";
import { SupportError } from "./shared";
import styles from "./support.module.css";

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
  return <Modal open={step!==null} onClose={onClose} aria-labelledby={id} aria-describedby={`${id}-description`} className={styles.createModal}>
    <div className={`modal-content workspace-card ${styles.card} ${styles.createPanel} ${styles.actionPanel}`} aria-busy={busy}>
      <h2 id={id}>{step==="menu"?"Aksi tiket":step==="delete"?"Hapus permanen tiket?":"Tutup paksa tiket?"}</h2>
      <p id={`${id}-description`} className={styles.body}>{ticket.number}{step==="menu"?" · Pilih tindakan untuk tiket ini.":step==="delete"?" · Tiket, seluruh pesan dan data terkait tiket akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.":" · Percakapan akan ditutup tanpa persetujuan customer. Tiket tidak dapat dibuka kembali."}</p>
      {step==="menu"?<div className={styles.row}>
        <button type="button" data-modal-autofocus disabled={busy} onClick={onClose}>Batal</button>
        <button type="button" className={`ui-button ${styles.danger}`} disabled={busy||disabled} onClick={()=>onSelect(action)}>{action==="delete"?<Trash2 size={18} aria-hidden="true"/>:<CircleX size={18} aria-hidden="true"/>}{action==="delete"?"Hapus permanen":"Tutup paksa"}</button>
      </div>:<div className={styles.row}>
        <button type="button" ref={cancel} data-modal-autofocus disabled={busy} onClick={onClose}>Batal</button>
        <button type="button" className={`ui-button ${styles.danger}`} disabled={busy||disabled||conflict} onClick={onConfirm}>{busy?"Memproses…":step==="delete"?"Ya, hapus permanen":"Ya, tutup paksa"}</button>
      </div>}
      <SupportError message={error}/>
      {conflict&&<p className="field-hint">{onReload?"Perbarui daftar tiket sebelum melanjutkan.":"Tutup dialog dan muat ulang tiket sebelum melanjutkan."}</p>}
      {onReload?<button type="button" disabled={busy} onClick={onReload}>Perbarui daftar tiket</button>:<Link href={supportHref(true)} className={styles.link} onClick={event=>{if(busy)event.preventDefault();}}>Kembali ke antrean tiket</Link>}
    </div>
  </Modal>;
}
