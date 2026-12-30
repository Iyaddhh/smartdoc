"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, MoreHorizontal, Pencil, RefreshCw, Search, Trash2, X } from "lucide-react";
import DownloadLink from "@/components/DownloadLink";
import { showFailure, showSuccess, showUnfinished } from "@/components/Result";
import { showToast } from "@/components/Toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FileSheet from "@/components/ui/FileSheet";
import Modal from "@/components/ui/Modal";
import { ErrorText } from "@/components/ui/Notice";
import PageBody from "@/components/ui/PageBody";
import PageHeading from "@/components/ui/PageHeading";
import Pagination from "@/components/ui/Pagination";
import StatePanel from "@/components/ui/StatePanel";
import { batchDownloadDocuments, getDownloadUrl, listDocuments, permanentlyDeleteDocuments, renameDocument } from "@/lib/api/documents";
import type { DocumentItem } from "@/lib/api/types";
import { dateTime, formatBytes } from "@/lib/format";
import { isCompletedResponse } from "@/lib/success-feedback";
import { toolName, tools, type ToolId } from "@/lib/tools";
import { Availability, documentFile, documentName, Quota, RowsSkeleton } from "./HistoryParts";

type Listing = NonNullable<Awaited<ReturnType<typeof listDocuments>>["data"]>;

export default function History() {
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState("");
  const [feature, setFeature] = useState<ToolId | "">("");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [menu, setMenu] = useState<DocumentItem | null>(null);
  const [renaming, setRenaming] = useState<DocumentItem | null>(null);
  const [removing, setRemoving] = useState<DocumentItem[]>([]);
  const [busy, setBusy] = useState<"" | "rename" | "delete" | "zip">("");
  const [nameError, setNameError] = useState("");
  const version = useRef(0);
  const guard = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(draft.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [draft]);

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    const response = await listDocuments({ page, limit: pageSize, feature: feature || undefined, search: search || undefined });
    if (current !== version.current) return;
    if (response.success && response.data) {
      setListing(response.data); setReadError("");
      const last = Math.max(1, response.data.total_pages);
      if (page > last) setPage(last);
    } else setReadError(response.error || response.message || "Riwayat belum bisa dimuat.");
    setLoading(false);
  }, [page, pageSize, feature, search]);
  useEffect(() => {
    // Synchronise paginated remote data when the query changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const current = version;
    return () => { current.current++; };
  }, [load]);

  const items = listing?.items ?? [];
  const picked = items.filter((item) => selected.has(item.id));
  const allPicked = items.length > 0 && picked.length === items.length;
  const resetView = () => { setPage(1); setSelected(new Set()); };
  function toggle(id: string) {
    setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }

  async function exclusive(kind: typeof busy, action: () => Promise<void>) {
    if (guard.current) return;
    guard.current = true; setBusy(kind);
    try { await action(); } finally { guard.current = false; setBusy(""); }
  }
  const rename = (name: string) => exclusive("rename", async () => {
    if (!renaming || !name.trim()) { setNameError("Nama berkas tidak boleh kosong."); return; }
    const response = await renameDocument(renaming.id, name.trim());
    if (!isCompletedResponse(response)) { showUnfinished(response, "Nama belum diganti"); return; }
    setListing((current) => current && { ...current, items: current.items.map((item) => item.id === renaming.id ? { ...item, custom_name: response.data?.custom_name || name.trim() } : item) });
    setRenaming(null);
    showSuccess("Nama berkas sudah diganti.", "Nama diganti");
  });
  const remove = () => exclusive("delete", async () => {
    const ids = removing.map((item) => item.id);
    const response = await permanentlyDeleteDocuments(ids);
    if (!isCompletedResponse(response)) { showUnfinished(response, "Berkas belum dihapus"); return; }
    setSelected((current) => new Set([...current].filter((id) => !ids.includes(id))));
    setRemoving([]);
    showSuccess(`${response.data?.deleted_count ?? ids.length} berkas dihapus permanen.`, "Berkas dihapus");
    if (ids.length === items.length && page > 1) setPage(page - 1); else await load();
  });
  const downloadZip = () => exclusive("zip", async () => {
    try {
      const blob = await batchDownloadDocuments(picked.filter((item) => item.download_available).map((item) => item.id));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `smartdoc-${new Date().toISOString().slice(0, 10)}.zip`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("info", "Unduhan dimulai. Periksa daftar unduhan browser Anda.");
    } catch (error) { showFailure(error instanceof Error ? error.message : "ZIP belum bisa diunduh.", "ZIP belum bisa diunduh"); }
  });

  const actions = (item: DocumentItem) => {
    const name = documentName(item);
    return <>
      {item.download_available && <DownloadLink className="icon-btn" href={getDownloadUrl(item.id)} download={name} aria-label={`Unduh ${name}`} title="Unduh"><Download size={19} aria-hidden="true" /></DownloadLink>}
      <button type="button" className="icon-btn" aria-label={`Ganti nama ${name}`} title="Ganti nama" onClick={() => { setNameError(""); setRenaming(item); }}><Pencil size={18} aria-hidden="true" /></button>
      <button type="button" className="icon-btn icon-btn--danger" aria-label={`Hapus ${name}`} title="Hapus" onClick={() => { setRemoving([item]); }}><Trash2 size={18} aria-hidden="true" /></button>
    </>;
  };
  const counts = listing?.feature_counts;
  const filters: [ToolId | "", string, number | undefined][] = [["", "Semua", counts?.total], ...tools.map((tool): [ToolId, string, number | undefined] => [tool.id, tool.name, counts?.[tool.id]])];
  const quota = listing?.history_quota;
  const removeTitle = removing.length === 1 ? `Hapus ${documentName(removing[0])}?` : `Hapus ${removing.length} berkas?`;

  return <>
    <PageHeading title="Riwayat" actions={<>{quota && <Quota used={quota.used_bytes} limit={quota.limit_bytes} />}<button type="button" className="icon-btn" aria-label="Perbarui riwayat" title="Perbarui" disabled={loading} onClick={() => void load()}><RefreshCw size={19} aria-hidden="true" /></button></>} />
    <PageBody>
    <div className="history-tools">
      <label className="input-search"><span className="sr-only">Cari nama berkas</span><Search size={19} aria-hidden="true" /><input className="input" type="search" placeholder="Cari nama berkas" value={draft} onChange={(event) => setDraft(event.target.value)} /></label>
      <div className="chips chips--scroll" role="group" aria-label="Filter alat">{filters.map(([id, label, count]) => <button key={id || "all"} type="button" className="chip" aria-pressed={feature === id} onClick={() => { setFeature(id); resetView(); }}>{label}{count !== undefined && ` ${count}`}</button>)}</div>
    </div>
    {picked.length > 0 && <div className="batch-bar" role="region" aria-label="Tindakan untuk berkas terpilih">
      <strong role="status">{picked.length} berkas dipilih</strong>
      <button type="button" className="btn btn--light btn--sm" disabled={Boolean(busy) || !picked.some((item) => item.download_available)} onClick={() => void downloadZip()}><Download size={18} aria-hidden="true" />{busy === "zip" ? "Menyiapkan…" : "Unduh ZIP"}</button>
      <button type="button" className="btn btn--danger btn--sm" disabled={Boolean(busy)} onClick={() => { setRemoving(picked); }}>Hapus</button>
      <button type="button" className="icon-btn" aria-label="Batalkan pilihan" onClick={() => setSelected(new Set())}><X size={19} aria-hidden="true" /></button>
    </div>}
    {readError ? <StatePanel kind="failed" title="Riwayat belum bisa dimuat" role="alert" actions={<button type="button" className="btn" disabled={loading} onClick={() => void load()}>Muat ulang</button>}><p>{readError}</p></StatePanel>
      : !listing ? <RowsSkeleton rows={6} />
        : !items.length ? search ? <StatePanel kind="lost" title="Tidak ada yang cocok" actions={<button type="button" className="btn btn--soft" onClick={() => setDraft("")}>Hapus pencarian</button>}><p>Tidak ada berkas bernama &ldquo;{search}&rdquo;. Coba kata lain.</p></StatePanel>
          : <StatePanel kind="empty" title="Belum ada hasil" actions={<Link className="btn" href={feature ? tools.find((tool) => tool.id === feature)!.accountHref : "/alat"}>Pilih alat</Link>}><p>Berkas yang selesai diproses akan muncul di sini.</p></StatePanel>
          : <>
            <div className="history-head"><label className="check"><input type="checkbox" checked={allPicked} ref={(node) => { if (node) node.indeterminate = picked.length > 0 && !allPicked; }} onChange={() => setSelected(allPicked ? new Set() : new Set(items.map((item) => item.id)))} />Pilih semua di halaman ini</label></div>
            <ul className="list history-list" aria-busy={loading}>{items.map((item) => <li key={item.id} className={selected.has(item.id) ? "is-selected" : undefined}>
              <label className="check"><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} /><span className="sr-only">Pilih {documentName(item)}</span></label>
              <FileSheet name={documentFile(item)} />
              <div className="file__text history-name"><strong title={documentName(item)}>{documentName(item)}</strong><small>{toolName(item.feature)}, {dateTime(item.created_at)}</small></div>
              <div className="history-size num">{item.output_size ? formatBytes(item.output_size) : "-"}<small>{item.original_size ? `dari ${formatBytes(item.original_size)}` : ""}</small></div>
              <div className="history-state"><Availability document={item} /></div>
              <div className="history-actions only-wide">{actions(item)}</div>
              <button type="button" className="icon-btn only-phone history-more" aria-label={`Tindakan untuk ${documentName(item)}`} onClick={() => setMenu(item)}><MoreHorizontal size={20} aria-hidden="true" /></button>
            </li>)}</ul>
            <Pagination page={page} totalItems={listing.total_items} pageSize={pageSize} noun="berkas" loading={loading} onPageChange={(next) => { setPage(next); setSelected(new Set()); window.scrollTo({ top: 0 }); }} onPageSizeChange={(size) => { setPageSize(size); resetView(); }} />
          </>}
    </PageBody>
    <Modal open={menu !== null} onClose={() => setMenu(null)} aria-label="Tindakan berkas" className="modal--sheet">
      {menu && <div className="dialog menu-sheet">
        <div className="file"><FileSheet name={documentFile(menu)} /><div className="file__text"><strong>{documentName(menu)}</strong><small>{toolName(menu.feature)}</small></div><button type="button" className="icon-btn" aria-label="Tutup" onClick={() => setMenu(null)}><X size={19} aria-hidden="true" /></button></div>
        {menu.download_available && <DownloadLink href={getDownloadUrl(menu.id)} download={documentName(menu)}><Download size={20} aria-hidden="true" />Unduh</DownloadLink>}
        <button type="button" onClick={() => { setNameError(""); setRenaming(menu); setMenu(null); }}><Pencil size={20} aria-hidden="true" />Ganti nama</button>
        <button type="button" className="tone-bad" onClick={() => { setRemoving([menu]); setMenu(null); }}><Trash2 size={20} aria-hidden="true" />Hapus</button>
      </div>}
    </Modal>
    <Modal open={renaming !== null} onClose={busy ? undefined : () => setRenaming(null)} aria-labelledby="rename-title">
      {renaming && <form className="dialog" aria-busy={busy === "rename"} onSubmit={(event) => { event.preventDefault(); void rename(String(new FormData(event.currentTarget).get("name") || "")); }}>
        <h2 id="rename-title">Ganti nama berkas</h2>
        <label className="field">Nama baru<input className="input" name="name" data-modal-autofocus required maxLength={255} defaultValue={documentName(renaming)} disabled={busy === "rename"} /></label>
        <ErrorText>{nameError}</ErrorText>
        <div className="dialog__actions"><button type="button" className="btn btn--soft" disabled={Boolean(busy)} onClick={() => setRenaming(null)}>Batal</button><button type="submit" className="btn" disabled={Boolean(busy)}>{busy === "rename" ? "Menyimpan…" : "Simpan nama"}</button></div>
      </form>}
    </Modal>
    <ConfirmDialog open={removing.length > 0} title={removeTitle} confirmLabel={removing.length === 1 ? "Hapus berkas" : `Hapus ${removing.length} berkas`} busyLabel="Menghapus…" danger busy={busy === "delete"} onConfirm={() => void remove()} onClose={() => setRemoving([])}>
      <p>Berkas dan catatan riwayatnya dihapus permanen, dan tidak bisa dikembalikan.</p>
      {removing.length > 1 && <ul className="notes">{removing.slice(0, 5).map((item) => <li key={item.id}>{documentName(item)}</li>)}{removing.length > 5 && <li>dan {removing.length - 5} berkas lain</li>}</ul>}
    </ConfirmDialog>
  </>;
}
