"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, MoreHorizontal, RefreshCw, RotateCw, Send } from "lucide-react";
import { RowsSkeleton } from "@/components/history/HistoryParts";
import Notice, { ErrorText } from "@/components/ui/Notice";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import StatePanel from "@/components/ui/StatePanel";
import { deleteSupport, getSupport, readSupport, replySupport, supportHref, updateSupportStatus, type SupportStatus } from "@/lib/api/support";
import { dateTime } from "@/lib/format";
import { supportWorkflow } from "@/lib/support-workflow";
import { useSupportData, notifySupportChanged } from "@/hooks/useSupportData";
import { showSuccess, showUnfinished } from "@/components/Result";
import SupportActionsDialog, { type SupportActionStep } from "./SupportActionsDialog";
import { Status, kindLabels } from "./shared";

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
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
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
    guard.current=true;setBusy(true);setNotice("");
    const payload=attempt||{body:body.trim(),nonce:crypto.randomUUID()};setAttempt(payload);
    try {
      const response=await replySupport(admin,id,payload);
      if(response.success){setBody("");setAttempt(null);setNotice("Balasan terkirim.");setBefore(null);refresh();notifySupportChanged();}
      else {showUnfinished(response,"Balasan belum terkirim","Hasil pengiriman belum pasti. Coba kirim lagi dengan pesan yang sama; pengiriman tidak akan digandakan.");if(!response.outcomeUnknown)setAttempt(null);if(response.httpStatus===409)refresh();}
    } finally {guard.current=false;setBusy(false);}
  }
  async function changeStatus(next:SupportStatus) {
    if(guard.current||!data||conflict||attempt)return;
    guard.current=true;setBusy(true);setNotice("");
    try {
      const response=await updateSupportStatus(admin,id,next,data.ticket.version);
      if(response.success){showSuccess(next==="done"?"Hasil disetujui dan tiket ini selesai.":"Status tiket sudah diperbarui.",next==="done"?"Tiket selesai":"Status diperbarui");refresh();notifySupportChanged();}
      else {showUnfinished(response,"Belum berhasil","Hasil perubahan belum pasti. Muat ulang dan tinjau status tiket sebelum melanjutkan.");if(response.httpStatus===409||response.outcomeUnknown)setConflict(true);}
    } finally {guard.current=false;setBusy(false);}
  }
  function openActions() {
    if(!data||guard.current)return;
    setActionVersion(data.ticket.version);setTicketAction("menu");
  }
  async function confirmAction() {
    if(!admin||!data||guard.current||conflict||attempt||actionVersion===null||!ticketAction||ticketAction==="menu")return;
    guard.current=true;setBusy(true);setNotice("");
    try {
      const response=ticketAction==="delete"?await deleteSupport(id,actionVersion):await updateSupportStatus(true,id,"force_closed",actionVersion);
      if(response.success) {
        setTicketAction(null);notifySupportChanged();
        if(ticketAction==="delete"){showSuccess("Tiket dan semua pesannya dihapus permanen.","Tiket dihapus");router.replace(supportHref(true));}
        else {showSuccess("Percakapan ini tidak bisa dilanjutkan lagi.","Tiket ditutup");refresh();}
      } else {
        showUnfinished(response,"Belum berhasil","Hasil tindakan belum pasti. Tutup dialog, lalu periksa daftar atau muat ulang tiket sebelum melanjutkan.");
        if(response.httpStatus===409||response.httpStatus===404||response.outcomeUnknown)setConflict(true);
      }
    } finally {guard.current=false;setBusy(false);}
  }
  const ticket=data?.ticket;
  const workflow=ticket?supportWorkflow(admin,ticket.status):null;
  const open = ticket && ticket.status !== "done" && ticket.status !== "force_closed";
  const locked = busy || loading;
  return <>
    <Link className="link back-link" href={supportHref(admin)}><ChevronLeft size={18} aria-hidden="true" />Semua tiket</Link>
    <PageHeading title={ticket?.title || "Tiket bantuan"} description={ticket && <>{ticket.number}, {kindLabels[ticket.kind]}{ticket.owner && <>, {ticket.owner.name} ({ticket.owner.email})</>}</>}
      actions={<>{ticket && <Status value={ticket.status} />}
        <button type="button" className="icon-btn" aria-label="Muat ulang tiket" title="Muat ulang" disabled={locked} onClick={reload}><RefreshCw size={19} aria-hidden="true" /></button>
        {admin && ticket && <button type="button" className="icon-btn" aria-label={`Tindakan untuk tiket ${ticket.number}`} aria-haspopup="dialog" disabled={locked || conflict || !!attempt} onClick={openActions}><MoreHorizontal size={20} aria-hidden="true" /></button>}</>} />
    <PageBody>
    {error && !data && <StatePanel kind="failed" title="Tiket belum bisa dimuat" role="alert" actions={<button type="button" className="btn" onClick={reload}>Muat ulang</button>}><p>{error}</p></StatePanel>}
    {loading && !data && <RowsSkeleton rows={3} />}
    {ticket && data && <div className="stack">
      {workflow && <Notice tone={workflow.actions.length && !admin ? "warn" : "info"} title={workflow.title} actions={workflow.actions.length > 0 && workflow.actions.map(action => <button type="button" key={action.label} className={`btn btn--sm${action.primary ? "" : " btn--light"}`} disabled={locked || conflict || !!attempt} onClick={() => void changeStatus(action.target)}>{action.label}</button>)}>{workflow.description}</Notice>}
      <ErrorText>{readError}</ErrorText>
      {conflict && <Notice tone="warn">Muat ulang tiket dan periksa status terbaru sebelum mengubahnya lagi.</Notice>}
      {/* A sent reply is visible in the conversation; this only tells screen readers. */}
      <p className="sr-only" role="status">{notice}</p>
      <section className="stack" aria-label="Percakapan">
        {(data.next_before !== null || before !== null) && <div className="row">
          {data.next_before !== null && <button type="button" className="btn btn--soft btn--sm" disabled={locked} onClick={() => setBefore(data.next_before)}>Pesan sebelumnya</button>}
          {before !== null && <button type="button" className="btn btn--soft btn--sm" disabled={locked} onClick={() => setBefore(null)}>Ke pesan terbaru</button>}
        </div>}
        <ol className="chat">{data.messages.map(message => <li key={message.sequence} data-message-role={message.role} className={message.role === "user" ? "is-reporter" : undefined}>
          <strong>{message.role === "admin" ? "Tim SmartDoc" : "Pelapor"}{message.mine ? " (Anda)" : ""}</strong>
          <p>{message.body}</p>
          <time dateTime={message.created_at}>{dateTime(message.created_at)}</time>
        </li>)}</ol>
        {open || attempt ? <form className="composer" aria-label="Balas tiket" aria-busy={busy} onSubmit={send}>
          <label htmlFor={replyId} className="sr-only">Pesan balasan</label>
          <textarea className="input" id={replyId} name="reply" rows={2} placeholder="Tulis balasan" required maxLength={5000} value={body} disabled={busy || !!attempt} onChange={event => setBody(event.target.value)} aria-describedby={`${replyId}-help`} />
          <button type="submit" className="btn" disabled={locked || (!attempt && !body.trim())}>{attempt && !busy ? <RotateCw size={19} aria-hidden="true" /> : <Send size={19} aria-hidden="true" />}{busy ? "Mengirim…" : attempt ? "Kirim ulang" : "Kirim"}</button>
          <div className="composer__foot"><p id={`${replyId}-help`} className="hint">Jangan kirim password atau isi dokumen pribadi. {body.length > 4000 && `${body.length} dari 5.000 karakter.`}</p></div>
        </form> : <p className="hint">{ticket.status === "force_closed" ? "Percakapan ditutup oleh Admin." : "Percakapan ditutup karena tiket sudah selesai."}</p>}
      </section>
    </div>}
    </PageBody>
    {admin && ticket && <SupportActionsDialog ticket={ticket} step={ticketAction} onSelect={setTicketAction}
      onClose={() => { if (!guard.current) setTicketAction(null); }} onConfirm={() => void confirmAction()}
      busy={busy} disabled={loading || conflict || !!attempt} conflict={conflict} />}
  </>;
}
