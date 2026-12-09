"use client";
import { useCallback, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import PageHeading from "@/components/ui/PageHeading";
import { Pagination } from "@/components/admin/shared";
import { deleteSupport, listSupport, supportHref, updateSupportStatus, type SupportFilters, type Ticket } from "@/lib/api/support";
import { notifySupportChanged, useSupportData } from "@/hooks/useSupportData";
import CreateTicket from "./CreateTicket";
import SupportActionsDialog, { type SupportActionStep } from "./SupportActionsDialog";
import { Status, SupportError, statusLabels, kindLabels, time } from "./shared";
import styles from "./support.module.css";

const empty:SupportFilters={search:"",status:"",kind:"",unread:false};
export default function SupportList({admin=false}:{admin?:boolean}) {
  const [filters,setFilters]=useState(empty),[draft,setDraft]=useState(empty),[page,setPage]=useState(1);
  const loader=useCallback(()=>listSupport(admin,page,filters),[admin,page,filters]);
  const {data,error,loading,refresh}=useSupportData(loader);
  const [selected,setSelected]=useState<Ticket|null>(null),[step,setStep]=useState<SupportActionStep>(null);
  const [busy,setBusy]=useState(false),[actionError,setActionError]=useState(""),[notice,setNotice]=useState("");
  const [conflict,setConflict]=useState(false);
  const guard=useRef(false);
  function closeActions() {if(!guard.current)setStep(null);}
  function reload() {
    if(guard.current)return;
    setStep(null);setConflict(false);setActionError("");refresh();
  }
  function openActions(ticket:Ticket) {
    if(guard.current||loading||conflict)return;
    setSelected({...ticket});setActionError("");setStep("menu");
  }
  async function confirmAction() {
    if(!admin||!selected||guard.current||conflict||!step||step==="menu")return;
    guard.current=true;setBusy(true);setActionError("");setNotice("");
    try {
      const response=step==="delete"?await deleteSupport(selected.id,selected.version):await updateSupportStatus(true,selected.id,"force_closed",selected.version);
      if(response.success) {
        setStep(null);setNotice(step==="delete"?`Tiket ${selected.number} dihapus permanen.`:`Tiket ${selected.number} ditutup paksa.`);
        notifySupportChanged();
        if(step==="delete"&&data?.items.length===1&&page>1)setPage(value=>value-1);
        else refresh();
      } else {
        setActionError(response.outcomeUnknown?"Hasil tindakan belum pasti. Perbarui daftar dan periksa tiket sebelum melanjutkan.":response.message);
        if(response.httpStatus===409||response.httpStatus===404||response.outcomeUnknown)setConflict(true);
      }
    } finally {guard.current=false;setBusy(false);}
  }
  return <section className={`workspace-page ${styles.stack}`}>
    <div className={`admin-page-heading ${styles.row}`}><PageHeading title={admin?"Bantuan & Feedback":"Pusat Bantuan"} description={admin?"Tanggapi kendala, pertanyaan, dan saran yang dikirim pengguna.":"Kirim laporan dan lanjutkan percakapan dengan Tim SmartDoc."}/><div className={styles.row}>{!admin&&<CreateTicket/>}<button type="button" onClick={reload} disabled={loading||busy}>{loading?"Memuat…":"Perbarui tiket"}</button></div></div>
    <h2>{admin?"Antrean tiket":"Tiket saya"}</h2>
    <form className="workspace-toolbar" onSubmit={event=>{event.preventDefault();setFilters({...draft,search:draft.search.trim()});setPage(1);}}>
      <label>Cari tiket<input type="search" name="search" maxLength={160} placeholder={admin?"Judul, nomor, atau email":"Judul atau nomor tiket"} value={draft.search} onChange={event=>setDraft({...draft,search:event.target.value})}/></label>
      <label>Status<select name="status" value={draft.status} onChange={event=>setDraft({...draft,status:event.target.value})}><option value="">Semua status</option>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Jenis<select name="kind" value={draft.kind} onChange={event=>setDraft({...draft,kind:event.target.value})}><option value="">Semua jenis</option>{Object.entries(kindLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label className="check-label"><input type="checkbox" name="unread" checked={draft.unread} onChange={event=>setDraft({...draft,unread:event.target.checked})}/>Belum dibaca</label>
      <button type="submit" disabled={loading}>Terapkan</button><button type="button" disabled={loading} onClick={()=>{setDraft(empty);setFilters(empty);setPage(1);}}>Reset filter</button>
    </form>
    <SupportError message={error}/>
    {step===null&&<SupportError message={actionError}/>}
    {conflict&&step===null&&<p className={styles.notice}>Perbarui tiket dan periksa status terbaru sebelum menjalankan aksi lagi.</p>}
    {notice&&<p role="status" className={styles.notice}>{notice}</p>}
    {loading&&!data&&<p role="status">Memuat tiket…</p>}
    <div className={styles.stack} aria-busy={loading}>{data?.items.map(ticket=><article key={ticket.id} className={`workspace-card ${styles.card}`}>
      <div className={`${styles.row} ${styles.between}`}><span className={styles.meta}>{ticket.number} · {kindLabels[ticket.kind]}</span><div className={styles.row}><Status value={ticket.status}/>{admin&&<button type="button" className={`ui-button ${styles.actionTrigger}`} title="Aksi tiket" aria-haspopup="dialog" aria-label={`Aksi tiket ${ticket.number}`} disabled={busy||loading||conflict} onClick={()=>openActions(ticket)}><Pencil size={18} aria-hidden="true"/></button>}</div></div>
      <h2><Link className={styles.link} href={`${supportHref(admin)}/${ticket.id}`}>{ticket.title}</Link></h2>
      {ticket.owner&&<p className={styles.meta}>{ticket.owner.name} · {ticket.owner.email}</p>}
      <p className={styles.meta}>Diperbarui {time(ticket.updated_at)} · {ticket.message_count} pesan{ticket.unread?" · Belum dibaca":""}</p>
    </article>)}</div>
    {!loading&&!error&&data&&!data.items.length&&<p>Tidak ada tiket yang sesuai filter.</p>}
    {data&&<Pagination data={data} page={page} onChange={setPage} disabled={loading}/>}
    {admin&&selected&&<SupportActionsDialog ticket={selected} step={step} onSelect={setStep} onClose={closeActions}
      onConfirm={()=>void confirmAction()} onReload={reload} busy={busy} disabled={loading} error={actionError} conflict={conflict}/>}
  </section>;
}
