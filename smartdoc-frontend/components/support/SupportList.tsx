"use client";
import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, RefreshCw, Search } from "lucide-react";
import { RowsSkeleton } from "@/components/history/HistoryParts";
import Notice from "@/components/ui/Notice";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { deleteSupport, listSupport, supportHref, updateSupportStatus, type SupportFilters, type Ticket } from "@/lib/api/support";
import { dateTime } from "@/lib/format";
import { notifySupportChanged, useSupportData } from "@/hooks/useSupportData";
import { showSuccess, showUnfinished } from "@/components/Result";
import CreateTicket from "./CreateTicket";
import SupportActionsDialog, { type SupportActionStep } from "./SupportActionsDialog";
import { Status, statusLabels, kindLabels } from "./shared";

const empty:SupportFilters={search:"",status:"",kind:"",unread:false};
export default function SupportList({admin=false,initialStatus}:{admin?:boolean;initialStatus?:string}) {
  const first:SupportFilters=initialStatus&&initialStatus in statusLabels?{...empty,status:initialStatus as SupportFilters["status"]}:empty;
  const [filters,setFilters]=useState(first),[draft,setDraft]=useState(first),[page,setPage]=useState(1);
  const loader=useCallback(()=>listSupport(admin,page,filters),[admin,page,filters]);
  const {data,error,loading,refresh}=useSupportData(loader);
  const [selected,setSelected]=useState<Ticket|null>(null),[step,setStep]=useState<SupportActionStep>(null);
  const [busy,setBusy]=useState(false);
  const [conflict,setConflict]=useState(false);
  const guard=useRef(false);
  function closeActions() {if(!guard.current)setStep(null);}
  function reload() {
    if(guard.current)return;
    setStep(null);setConflict(false);refresh();
  }
  function openActions(ticket:Ticket) {
    if(guard.current||loading||conflict)return;
    setSelected({...ticket});setStep("menu");
  }
  async function confirmAction() {
    if(!admin||!selected||guard.current||conflict||!step||step==="menu")return;
    guard.current=true;setBusy(true);
    try {
      const response=step==="delete"?await deleteSupport(selected.id,selected.version):await updateSupportStatus(true,selected.id,"force_closed",selected.version);
      if(response.success) {
        setStep(null);showSuccess(step==="delete"?`Tiket ${selected.number} dihapus permanen.`:`Tiket ${selected.number} ditutup paksa.`,step==="delete"?"Tiket dihapus":"Tiket ditutup");
        notifySupportChanged();
        if(step==="delete"&&data?.items.length===1&&page>1)setPage(value=>value-1);
        else refresh();
      } else {
        showUnfinished(response,"Belum berhasil","Hasil tindakan belum pasti. Perbarui daftar dan periksa tiket sebelum melanjutkan.");
        if(response.httpStatus===409||response.httpStatus===404||response.outcomeUnknown)setConflict(true);
      }
    } finally {guard.current=false;setBusy(false);}
  }
  const filtered = Boolean(filters.search || filters.status || filters.kind || filters.unread);
  const apply = (next: SupportFilters) => { setDraft(next); setFilters({ ...next, search: next.search.trim() }); setPage(1); };
  return <>
    <PageHeading title={admin ? "Tiket bantuan" : "Bantuan"} description={admin ? "Tanggapi kendala, pertanyaan, dan saran dari pengguna." : "Laporkan kendala, tanyakan sesuatu, atau kirim saran."}
      actions={<><button type="button" className="icon-btn" aria-label="Perbarui daftar tiket" title="Perbarui" onClick={reload} disabled={loading || busy}><RefreshCw size={19} aria-hidden="true" /></button>{!admin && <CreateTicket />}</>} />
    <PageBody>
    <form className="filters" onSubmit={event => { event.preventDefault(); apply(draft); }}>
      <label className="input-search"><span className="sr-only">Cari tiket</span><Search size={19} aria-hidden="true" /><input className="input" type="search" name="search" maxLength={160} placeholder={admin ? "Judul, nomor, atau email" : "Judul atau nomor tiket"} value={draft.search} onChange={event => setDraft({ ...draft, search: event.target.value })} /></label>
      <select className="input" name="status" aria-label="Status" value={draft.status} onChange={event => apply({ ...draft, status: event.target.value })}><option value="">Semua status</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select className="input" name="kind" aria-label="Jenis" value={draft.kind} onChange={event => apply({ ...draft, kind: event.target.value })}><option value="">Semua jenis</option>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <button type="submit" className="btn btn--soft" disabled={loading}>Cari</button>
      <label className="check filters__check"><input type="checkbox" name="unread" checked={draft.unread} onChange={event => apply({ ...draft, unread: event.target.checked })} />Hanya yang belum dibaca</label>
    </form>
    {conflict && step === null && <Notice tone="warn">Perbarui daftar dan periksa status terbaru sebelum mencoba lagi.</Notice>}
    {error && !data ? <StatePanel kind="failed" title="Tiket belum bisa dimuat" role="alert" actions={<button type="button" className="btn" onClick={reload}>Muat ulang</button>}><p>{error}</p></StatePanel>
      : !data ? <RowsSkeleton />
        : !data.items.length ? filtered ? <StatePanel kind="lost" title="Tidak ada yang cocok" actions={<button type="button" className="btn btn--soft" onClick={() => apply(empty)}>Hapus filter</button>}><p>Coba kata kunci atau filter lain.</p></StatePanel>
          : <StatePanel kind="empty" title="Belum ada tiket"><p>{admin ? "Tiket baru dari pengguna akan muncul di sini." : "Kalau ada kendala atau saran, buat tiket pertama Anda."}</p></StatePanel>
          : <><ul className="list tickets" aria-busy={loading}>{data.items.map(ticket => <li key={ticket.id}>
            <span className={`ticket-dot${ticket.unread ? " is-unread" : ""}`} aria-hidden="true" />
            <Link href={`${supportHref(admin)}/${ticket.id}`} className="file__text">
              <strong>{ticket.title}{ticket.unread && <span className="sr-only"> (belum dibaca)</span>}</strong>
              <small>{ticket.number}, {kindLabels[ticket.kind]}{ticket.owner ? `, ${ticket.owner.email}` : ""}</small>
              <small>{ticket.message_count} pesan, {dateTime(ticket.updated_at)}</small>
            </Link>
            <Status value={ticket.status} />
            {admin && <button type="button" className="icon-btn" aria-haspopup="dialog" aria-label={`Tindakan untuk tiket ${ticket.number}`} disabled={busy || loading || conflict} onClick={() => openActions(ticket)}><MoreHorizontal size={20} aria-hidden="true" /></button>}
          </li>)}</ul>
            <Pagination page={page} totalItems={data.total} pageSize={data.page_size} noun="tiket" loading={loading} onPageChange={setPage} /></>}
    </PageBody>
    {admin && selected && <SupportActionsDialog ticket={selected} step={step} onSelect={setStep} onClose={closeActions}
      onConfirm={() => void confirmAction()} onReload={reload} busy={busy} disabled={loading} conflict={conflict} />}
  </>;
}
