"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Send, RotateCw, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PageHeading from "@/components/ui/PageHeading";
import { deleteSupport, getSupport, readSupport, replySupport, supportHref, updateSupportStatus, type SupportStatus } from "@/lib/api/support";
import { useSupportData, notifySupportChanged } from "@/hooks/useSupportData";
import { supportWorkflow } from "@/lib/support-workflow";
import { Status, SupportError, kindLabels, time } from "./shared";
import SupportActionsDialog, { type SupportActionStep } from "./SupportActionsDialog";
import styles from "./support.module.css";

export default function SupportDetail({id,admin=false}:{id:string;admin?:boolean}) {
  const replyId=useId();
  const router=useRouter();
  const [ticketAction,setTicketAction]=useState<SupportActionStep>(null);
  const [actionVersion,setActionVersion]=useState<number|null>(null);
  const [before,setBefore]=useState<number|null>(null);
  const loader=useCallback(()=>getSupport(admin,id,before),[admin,id,before]);
  const {data,error,loading,refresh}=useSupportData(loader);
  const [body,setBody]=useState("");
  const [attempt,setAttempt]=useState<{body:string;nonce:string}|null>(null);
  const [busy,setBusy]=useState(false),[actionError,setActionError]=useState(""),[notice,setNotice]=useState("");
  const [replyError,setReplyError]=useState("");
  const [readError,setReadError]=useState("");
  const [conflict,setConflict]=useState(false);
  const guard=useRef(false), acknowledged=useRef(0);
  useEffect(()=>{
    let active=true;
    async function acknowledge() {
      if(!data || before!==null || !data.ticket.unread || document.visibilityState!=="visible" || data.observed_sequence<=acknowledged.current)return;
      const sequence=data.observed_sequence;acknowledged.current=sequence;
      const response=await readSupport(admin,id,sequence);
      if(response.success) {notifySupportChanged();if(active)setReadError("");}
      else {acknowledged.current=0;if(active)setReadError("Penanda baca belum tersimpan. Muat ulang tiket untuk mencoba kembali.");}
    }
    void acknowledge();return ()=>{active=false;};
  },[data,before,admin,id]);

  function reload() {setConflict(false);refresh();}
  async function send(event:React.FormEvent) {
    event.preventDefault();if(guard.current||!data||(!attempt&&!body.trim()))return;
    guard.current=true;setBusy(true);setReplyError("");setNotice("");
    const payload=attempt||{body:body.trim(),nonce:crypto.randomUUID()};setAttempt(payload);
    try {
      const response=await replySupport(admin,id,payload);
      if(response.success){setBody("");setAttempt(null);setNotice("Balasan terkirim.");setBefore(null);refresh();notifySupportChanged();}
      else {setReplyError(response.outcomeUnknown?"Hasil pengiriman belum pasti. Coba kirim lagi dengan pesan yang sama; pengiriman tidak akan digandakan.":response.message);if(!response.outcomeUnknown)setAttempt(null);if(response.httpStatus===409)refresh();}
    } finally {guard.current=false;setBusy(false);}
  }
  async function changeStatus(next:SupportStatus) {
    if(guard.current||!data||conflict||attempt)return;
    guard.current=true;setBusy(true);setActionError("");setNotice("");
    try {
      const response=await updateSupportStatus(admin,id,next,data.ticket.version);
      if(response.success){setNotice(next==="done"?"Hasil disetujui. Tiket selesai.":"Status tiket diperbarui.");refresh();notifySupportChanged();}
      else {setActionError(response.outcomeUnknown?"Hasil perubahan belum pasti. Muat ulang dan tinjau status tiket sebelum melanjutkan.":response.message);if(response.httpStatus===409||response.outcomeUnknown)setConflict(true);}
    } finally {guard.current=false;setBusy(false);}
  }
  function openActions() {
    if(!data||guard.current)return;
    setActionError("");setActionVersion(data.ticket.version);setTicketAction("menu");
  }
  async function confirmAction() {
    if(!admin||!data||guard.current||conflict||attempt||actionVersion===null||!ticketAction||ticketAction==="menu")return;
    guard.current=true;setBusy(true);setActionError("");setNotice("");
    try {
      const response=ticketAction==="delete"?await deleteSupport(id,actionVersion):await updateSupportStatus(true,id,"force_closed",actionVersion);
      if(response.success) {
        setTicketAction(null);notifySupportChanged();
        if(ticketAction==="delete")router.replace(supportHref(true));
        else {setNotice("Tiket ditutup paksa.");refresh();}
      } else {
        setActionError(response.outcomeUnknown?"Hasil tindakan belum pasti. Tutup dialog, lalu periksa daftar atau muat ulang tiket sebelum melanjutkan.":response.message);
        if(response.httpStatus===409||response.httpStatus===404||response.outcomeUnknown)setConflict(true);
      }
    } finally {guard.current=false;setBusy(false);}
  }
  const ticket=data?.ticket;
  const workflow=ticket?supportWorkflow(admin,ticket.status):null;
  return <section className={`workspace-page ${styles.stack}`}>
    <nav aria-label="Breadcrumb"><Link className={styles.link} href={supportHref(admin)}>{admin?"Bantuan & Feedback":"Pusat Bantuan"}</Link><span> / {ticket?.number||"Detail tiket"}</span></nav>
    <div className="admin-page-heading"><PageHeading title={ticket?.title||"Detail tiket bantuan"} description={ticket?`${ticket.number} · ${kindLabels[ticket.kind]}`:"Percakapan bantuan SmartDoc."}/><button type="button" disabled={loading||busy} onClick={reload}>{loading?"Memuat…":"Muat ulang tiket"}</button></div>
    <SupportError message={error}/><SupportError message={readError}/><SupportError message={actionError}/>
    {notice&&<p role="status" className={styles.notice}>{notice}</p>}
    {conflict&&<p className={styles.notice}>Muat ulang tiket dan tinjau status terbaru sebelum mengubahnya lagi.</p>}
    {loading&&!data&&<p role="status">Memuat percakapan…</p>}
    {ticket&&data&&<>
      <div className={`workspace-card ${styles.card}`}>
        <div className={`${styles.row} ${styles.between}`}><Status value={ticket.status}/><span className={styles.meta}>{ticket.message_count}/200 pesan · Diperbarui {time(ticket.updated_at)}</span>{admin&&<button type="button" className={`ui-button ${styles.actionTrigger}`} title="Aksi tiket" aria-label={`Aksi tiket ${ticket.number}`} aria-haspopup="dialog" disabled={busy||loading||conflict||!!attempt} onClick={openActions}><Pencil size={18} aria-hidden="true"/></button>}</div>
        {ticket.owner&&<p className={styles.meta}>Pengirim: {ticket.owner.name} · {ticket.owner.email}</p>}
        {workflow&&<div className={styles.stack}>
          <p className="field-hint">{workflow.description}</p>
          {!!workflow.actions.length&&<div className={styles.row} role="group" aria-label="Tindakan tiket">{workflow.actions.map(action=><button type="button" key={action.label} className={`ui-button${action.primary?" ui-button--primary":""}`} disabled={busy||loading||conflict||!!attempt} onClick={()=>void changeStatus(action.target)}>{action.label}</button>)}</div>}
        </div>}
        {ticket.kind==="feedback"&&<p className="field-hint">Done berarti tanggapan ditutup, bukan janji bahwa saran sudah diimplementasikan.</p>}
      </div>
      <section className={`workspace-card ${styles.card}`} aria-label="Percakapan tiket">
        <h2>Percakapan</h2>{(data.next_before!==null||before!==null)&&<div className={styles.row}>
          {data.next_before!==null&&<button type="button" disabled={loading||busy} onClick={()=>setBefore(data.next_before)}>Pesan sebelumnya</button>}
          {before!==null&&<button type="button" disabled={loading||busy} onClick={()=>setBefore(null)}>Ke pesan terbaru</button>}
        </div>}
        <ol className={styles.messages} aria-label="Pesan percakapan">{data.messages.map(message=><li key={message.sequence} data-message-role={message.role} className={`${styles.message}${message.role==="user"?` ${styles.reporter}`:""}`}>
          <div className={styles.bubble}>
            <strong className={styles.author}>{message.role==="admin"?"Admin":"Pelapor"}{message.mine?" · Anda":""}</strong>
            <p className={styles.body}>{message.body}</p>
            <time className={styles.messageTime} dateTime={message.created_at}>{time(message.created_at)}</time>
          </div>
        </li>)}</ol>
        {((ticket.status!=="done"&&ticket.status!=="force_closed")||attempt)?<form className={`workspace-form ${styles.composer}`} aria-label="Balas tiket" aria-busy={busy} onSubmit={send}>
          <label htmlFor={replyId} className={styles.hidden}>Pesan balasan</label>
          <div className={styles.composerRow}>
            <textarea id={replyId} name="reply" rows={2} placeholder="Tulis balasan…" required maxLength={5000} value={body} disabled={busy||!!attempt} onChange={event=>setBody(event.target.value)} aria-describedby={`${replyId}-help`}/>
            <button type="submit" className={`ui-button ui-button--primary ${styles.send}`} aria-label={busy?"Mengirim balasan":attempt?"Coba kirim lagi":"Kirim balasan"} disabled={busy||loading||(!attempt&&!body.trim())}>{attempt&&!busy?<RotateCw size={18} aria-hidden="true"/>:<Send size={18} aria-hidden="true"/>}<span className={styles.sendLabel}>{busy?"Mengirim…":attempt?"Coba kirim lagi":"Kirim balasan"}</span></button>
          </div>
          <SupportError message={replyError}/>
          <p id={`${replyId}-help`} className="field-hint">{body.length}/5.000 karakter. Jangan kirim password atau token. Balasan tidak mengubah status tiket.</p>
        </form>:<p className={styles.meta}>{ticket.status==="force_closed"?"Percakapan ditutup karena tiket ditutup paksa oleh Admin.":"Percakapan ditutup karena tiket sudah Done."}</p>}
      </section>
      {admin&&<SupportActionsDialog ticket={ticket} step={ticketAction} onSelect={setTicketAction}
        onClose={()=>{if(!guard.current)setTicketAction(null);}} onConfirm={()=>void confirmAction()}
        busy={busy} disabled={loading||conflict||!!attempt} error={actionError} conflict={conflict}/>}
    </>}
  </section>;
}
