"use client";
import { useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import { showSuccess, showUnfinished } from "@/components/Result";
import Segmented from "@/components/ui/Segmented";
import { createSupport, supportHref, type SupportKind, type TicketInput } from "@/lib/api/support";
import { notifySupportChanged } from "@/hooks/useSupportData";

const kinds = [["issue", "Kendala"], ["question", "Pertanyaan"], ["feedback", "Saran"]] as const;

export default function CreateTicket() {
  const router=useRouter();
  const titleId=useId(),descriptionId=useId();
  const [open,setOpen]=useState(false);
  const [title,setTitle]=useState(""),[body,setBody]=useState("");
  const [kind,setKind]=useState<SupportKind>("issue");
  const [attempt,setAttempt]=useState<TicketInput|null>(null);
  const [busy,setBusy]=useState(false);
  const guard=useRef(false);
  async function submit(event:React.FormEvent) {
    event.preventDefault();if(guard.current)return;
    guard.current=true;setBusy(true);
    const payload=attempt||{title:title.trim(),body:body.trim(),kind,nonce:crypto.randomUUID()};setAttempt(payload);
    try {
      const result=await createSupport(payload);
      if(result.success&&result.data){setOpen(false);setTitle("");setBody("");setKind("issue");setAttempt(null);notifySupportChanged();showSuccess("Tim SmartDoc akan membalas di halaman tiket ini.","Tiket terkirim");router.push(`${supportHref(false)}/${result.data.id}`);}
      else {showUnfinished(result,"Tiket belum terkirim","Hasil pengiriman belum pasti. Coba kirim lagi dengan isi yang sama, atau tutup dialog untuk memeriksa daftar tiket.");if(!result.outcomeUnknown)setAttempt(null);}
    } finally {guard.current=false;setBusy(false);}
  }
  return <>
    <button type="button" className="btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><Plus size={19} aria-hidden="true" />Buat tiket</button>
    <Modal open={open} onClose={busy ? undefined : () => setOpen(false)} aria-labelledby={titleId} aria-describedby={descriptionId}>
      <form onSubmit={submit} className="dialog dialog--wide" aria-busy={busy}>
        <h2 id={titleId}>Buat tiket</h2>
        <p id={descriptionId} className="muted">Jelaskan kendala, pertanyaan, atau saran. Paling banyak 10 tiket yang belum selesai.</p>
        <fieldset className="stack" disabled={busy || !!attempt}>
          <label className="field">Judul<input className="input" name="title" data-modal-autofocus minLength={3} maxLength={160} required value={title} onChange={event => setTitle(event.target.value)} /></label>
          <div className="field"><span>Jenis</span><Segmented label="Jenis tiket" value={kind} options={kinds} onChange={setKind} disabled={busy || !!attempt} /></div>
          <label className="field">Penjelasan<textarea className="input" name="body" rows={5} required maxLength={5000} value={body} onChange={event => setBody(event.target.value)} /><small>{body.length} dari 5.000 karakter. Jangan kirim password atau dokumen pribadi.</small></label>
        </fieldset>
        <div className="dialog__actions"><button type="button" className="btn btn--soft" disabled={busy} onClick={() => setOpen(false)}>Tutup</button><button className="btn" type="submit" disabled={busy} aria-busy={busy}>{busy ? "Mengirim…" : attempt ? "Kirim ulang" : "Kirim tiket"}</button></div>
      </form>
    </Modal>
  </>;
}
