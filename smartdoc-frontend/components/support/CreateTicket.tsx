"use client";
import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { createSupport, supportHref, type SupportKind, type TicketInput } from "@/lib/api/support";
import { notifySupportChanged } from "@/hooks/useSupportData";
import { kindLabels, SupportError } from "./shared";
import styles from "./support.module.css";

export default function CreateTicket() {
  const router=useRouter();
  const titleId=useId(),descriptionId=useId();
  const [open,setOpen]=useState(false);
  const [title,setTitle]=useState(""),[body,setBody]=useState("");
  const [kind,setKind]=useState<SupportKind>("issue");
  const [attempt,setAttempt]=useState<TicketInput|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const guard=useRef(false);
  async function submit(event:React.FormEvent) {
    event.preventDefault();if(guard.current)return;
    guard.current=true;setBusy(true);setError("");
    const payload=attempt||{title:title.trim(),body:body.trim(),kind,nonce:crypto.randomUUID()};setAttempt(payload);
    try {
      const result=await createSupport(payload);
      if(result.success&&result.data){setOpen(false);setTitle("");setBody("");setKind("issue");setAttempt(null);setError("");notifySupportChanged();router.push(`${supportHref(false)}/${result.data.id}`);}
      else {setError(result.outcomeUnknown?"Hasil pengiriman belum pasti. Coba kirim lagi dengan isi yang sama, atau tutup dialog untuk memeriksa daftar tiket.":result.message);if(!result.outcomeUnknown)setAttempt(null);}
    } finally {guard.current=false;setBusy(false);}
  }
  return <>
    <button type="button" className="btn btn-primary" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><Plus size={16} aria-hidden="true"/>Buat tiket</button>
    <Modal open={open} onClose={busy?undefined:()=>setOpen(false)} className={styles.createModal} aria-labelledby={titleId} aria-describedby={descriptionId}>
    <form onSubmit={submit} className={`workspace-card workspace-form ${styles.card} ${styles.createPanel}`}>
    <div className={`${styles.row} ${styles.between}`}><h2 id={titleId}>Buat tiket bantuan</h2><button type="button" className={styles.close} aria-label="Tutup form tiket bantuan" disabled={busy} onClick={()=>setOpen(false)}><X size={18} aria-hidden="true"/></button></div>
    <p id={descriptionId} className="field-hint">Jelaskan kendala, pertanyaan, atau saran. Jangan kirim password, token, atau isi dokumen pribadi. Maksimal 10 tiket belum selesai.</p>
    <fieldset disabled={busy||!!attempt}>
      <label>Judul<input name="title" data-modal-autofocus minLength={3} maxLength={160} required value={title} onChange={event=>setTitle(event.target.value)} /></label>
      <label>Jenis laporan<select name="kind" value={kind} onChange={event=>setKind(event.target.value as SupportKind)}>{Object.entries(kindLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Penjelasan<textarea name="body" required maxLength={5000} value={body} onChange={event=>setBody(event.target.value)} /></label>
      <p className="field-hint">{body.length}/5.000 karakter. Lampiran belum tersedia.</p>
    </fieldset>
    <SupportError message={error}/><div className={styles.row}><button className="btn btn-primary" type="submit" disabled={busy}>{busy?"Mengirim…":attempt?"Coba kirim lagi":"Kirim tiket"}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>setOpen(false)}>Tutup</button></div>
  </form>
  </Modal>
  </>;
}
