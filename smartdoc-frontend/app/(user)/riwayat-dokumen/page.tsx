"use client";

import HistoryBatchActions from "@/components/tools/history/HistoryBatchActions";

import HistorySummary from "@/components/tools/history/HistorySummary";
import HistoryQuota, { type HistoryQuotaValue } from "@/components/tools/history/HistoryQuota";

import HistoryTable from "@/components/tools/history/HistoryTable";

import { ToolHeader, ToolPage, ToolStack } from "@/components/tools/ToolLayout";
import styles from "@/components/tools/tools.module.css";




import EmptyState from "@/components/EmptyState";
import { showToast } from "@/components/Toast";
import {
  permanentlyDeleteDocuments,
  batchDownloadDocuments,
  permanentlyDeleteDocument,
  DocumentItem,
  listDocuments,
  renameDocument
} from "@/lib/api";
import { isCompletedResponse, mutationFailure } from "@/lib/success-feedback";
import {
  AlertCircle,
  Combine,
  FileOutput,
  History,
  Layers,
  Minimize2,
  RefreshCw,
  Scissors,
  Search,
  ShieldCheck,
  RotateCw,
  ListOrdered
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type ActiveTab = "" | DocumentItem["feature"];

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

const TAB_CONFIG: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: "", label: "Semua Dokumen", icon: <Layers size={14} /> },
  { id: "converter", label: "Converter", icon: <FileOutput size={14} /> },
  { id: "compressor", label: "Compressor", icon: <Minimize2 size={14} /> },
  { id: "splitter", label: "Splitter", icon: <Scissors size={14} /> },
  { id: "merger", label: "Merger", icon: <Combine size={14} /> },
  { id: "watermark", label: "Watermark", icon: <ShieldCheck size={14} /> },
  { id: "organizer", label: "Atur halaman PDF", icon: <RotateCw size={14} /> },
  { id: "page_numbers", label: "Nomor halaman", icon: <ListOrdered size={14} /> },
];

export default function RiwayatDokumenPage() {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [allDocsCount, setAllDocsCount] = useState<Record<string, number>>({
    total: 0,
    converter: 0,
    compressor: 0,
    splitter: 0,
    merger: 0,
    watermark: 0,
    organizer: 0,
    page_numbers: 0,
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Minimum & default 10
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [countsLoaded, setCountsLoaded] = useState(false);
  const [historyQuota, setHistoryQuota] = useState<HistoryQuotaValue | null>(null);
  const readVersion = useRef(0);
  const deleteGuard = useRef(false);

  // Multi-select state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);

  // Debounce search query to prevent excessive backend queries
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchDocs = useCallback(async () => {
    const version = ++readVersion.current;
    setLoading(true);
    setFetchError(null);

    const res = await listDocuments({
      page,
      limit: pageSize,
      feature: activeTab || undefined,
      search: debouncedSearchQuery.trim() || undefined,
    });
    if (version !== readVersion.current) return;

    if (res.success && res.data) {
      setDocs(res.data.items);
      const total = res.data.total_items ?? res.data.items.length;
      setTotalItems(total);
      const lastPage=Math.max(1,res.data.total_pages ?? Math.ceil(total/pageSize));
      setTotalPages(lastPage);
      if(page>lastPage)setPage(lastPage);
    } else {
      const err = res.error || "Gagal memuat riwayat dokumen";
      setFetchError(err);
      showToast("error", err, "Koneksi Bermasalah");
    }

    if (res.success && res.data?.feature_counts) {
      setAllDocsCount(res.data.feature_counts);
      setCountsLoaded(true);
    }
    if (res.success && res.data?.history_quota) setHistoryQuota(res.data.history_quota);

    setLoading(false);
  }, [page, pageSize, activeTab, debouncedSearchQuery]);

  useEffect(() => {
    // Synchronize paginated remote data when the query changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDocs();
    const versionRef = readVersion;
    return () => { versionRef.current++; };
  }, [fetchDocs]);

  const filteredDocs = docs;

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    setPage(1);
    setSearchQuery("");
    setSelectedIds(new Set());
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages && newPage !== page) {
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  };

  const handleRenameStart = (doc: DocumentItem) => {
    setRenaming(doc.id);
    setRenameValue(doc.custom_name || doc.original_file || "");
  };

  const handleRenameSubmit = async (docId: string) => {
    if (!renameValue.trim()) {
      showToast("warning", "Nama dokumen tidak boleh kosong.", "Validasi");
      return;
    }
    const res = await renameDocument(docId, renameValue.trim());
    if (isCompletedResponse(res)) {
      setDocs((prev) =>
        prev.map((d) => (d.id === docId ? { ...d, custom_name: renameValue.trim() } : d))
      );
      setRenaming(null);
      showToast("success", "Nama dokumen berhasil diperbarui.", "Berhasil Disimpan");
    } else {
      showToast("error", mutationFailure(res), "Gagal Mengubah");
    }
  };

  const handleDelete = async (docId: string, name: string) => {
    if(deleteGuard.current)return;
    if(!confirm(`Hapus permanen "${name}" beserta berkas dan riwayat terkait? Tindakan ini tidak dapat dibatalkan.`))return;
    deleteGuard.current=true;setDeletingId(docId);
    try {
      const res=await permanentlyDeleteDocument(docId);
      if(isCompletedResponse(res)) {
        setSelectedIds(prev=>{const next=new Set(prev);next.delete(docId);return next;});
        if(docs.length===1&&page>1)setPage(value=>value-1);else void fetchDocs();
        showToast("success",`Dokumen "${name}" dihapus permanen.`);
      } else showToast("error",mutationFailure(res),"Gagal Menghapus");
    } finally {deleteGuard.current=false;setDeletingId(null);}
  };

  // Multi-Select Handlers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const isAllSelected =
    filteredDocs.length > 0 && filteredDocs.every((d) => selectedIds.has(d.id));
  const isSomeSelected =
    filteredDocs.some((d) => selectedIds.has(d.id)) && !isAllSelected;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      const allIds = new Set(filteredDocs.map((d) => d.id));
      setSelectedIds(allIds);
    }
  };

  const handleBatchDelete = async () => {
    if(deleteGuard.current||selectedIds.size===0)return;
    if(!confirm(`Hapus permanen ${selectedIds.size} dokumen terpilih beserta berkas dan riwayat terkait? Tindakan ini tidak dapat dibatalkan.`))return;
    deleteGuard.current=true;setIsBatchDeleting(true);
    try {
      const res=await permanentlyDeleteDocuments(Array.from(selectedIds));
      if(isCompletedResponse(res)) {
        const remaining=docs.filter(doc=>!selectedIds.has(doc.id));setSelectedIds(new Set());
        if(!remaining.length&&page>1)setPage(value=>value-1);else void fetchDocs();
        showToast("success",`${res.data?.deleted_count??0} dokumen dihapus permanen.`);
      } else showToast("error",mutationFailure(res),"Gagal Menghapus");
    } finally {deleteGuard.current=false;setIsBatchDeleting(false);}
  };

  const handleBatchDownload = async () => {
    const count = selectedIds.size;
    if (count === 0) return;

    setIsBatchDownloading(true);
    try {
      const idArray = Array.from(selectedIds);
      const blob = await batchDownloadDocuments(idArray);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `smartdoc_batch_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showToast("info", "Paket dokumen siap. Unduhan dimulai; periksa daftar unduhan browser Anda.");
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Gagal mengunduh kumpulan dokumen.", "Kendala Unduhan");
    } finally {
      setIsBatchDownloading(false);
    }
  };

  return (
    <ToolPage>
      {/* Header */}
      <ToolHeader title="Riwayat dokumen" description="Temukan hasil pemrosesan, unduh, atau kelola dokumen Anda." align="end" actions={<button className="btn btn-secondary btn-sm" onClick={fetchDocs} disabled={loading}><RefreshCw size={13} className={loading ? "animate-spin" : ""} />Perbarui data</button>} />

      {/* Floating Sticky Batch Action Toolbar (When 1+ items selected) */}
      {selectedIds.size > 0 && (
        <HistoryBatchActions
          selectedIds={selectedIds}
          toggleSelectAll={toggleSelectAll}
          isAllSelected={isAllSelected}
          filteredDocs={filteredDocs}
          handleBatchDownload={handleBatchDownload}
          isBatchDownloading={isBatchDownloading}
          handleBatchDelete={handleBatchDelete}
          isBatchDeleting={isBatchDeleting}
        />
      )}

      {/* Filter Tabs & Search Controls */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          borderBottom: "1px solid var(--color-ash)",
          paddingBottom: "12px",
        }}
      >
        {/* Category Pill Group */}
        <div className={styles.filterTabs} role="group" aria-label="Filter riwayat per fitur">
          {TAB_CONFIG.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = countsLoaded ? allDocsCount[tab.id || "total"] ?? 0 : null;

            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={styles.filterTab}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {count !== null && <span className={styles.filterCount}>{count}</span>}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div style={{ position: "relative", minWidth: "220px", flex: "1 1 auto", maxWidth: "320px" }}>
          <Search
            size={15}
            style={{
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--color-graphite)",
              pointerEvents: "none",
            }}
          />
          <input
            className="input input--compact"
            style={{ paddingLeft: "32px", height: "36px" }}
            aria-label="Cari nama dokumen"
            placeholder="Cari nama dokumen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <HistoryQuota quota={historyQuota} />

      {/* Summary Metrics */}
      <HistorySummary
        handleTabChange={handleTabChange}
        allDocsCount={allDocsCount}
        countsLoaded={countsLoaded}
      />

      {/* Error state banner */}
      {fetchError && (
        <div className="alert alert-error animate-fade-in" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
          <div className={styles.row8}>
            <AlertCircle size={16} className={styles.noShrink} />
            <span>{fetchError}</span>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={fetchDocs} style={{ background: "var(--color-canvas-white)" }}>
            <RefreshCw size={13} /> Coba Lagi
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <ToolStack gap={8}>
          {[...Array(5)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 56, borderRadius: "var(--radius-cards)" }} />
          ))}
        </ToolStack>
      ) : filteredDocs.length === 0 ? (
        /* Empty State */
        <EmptyState
          icon={
            activeTab === "converter" ? (
              <FileOutput size={36} className={styles.textBlue} />
            ) : activeTab === "compressor" ? (
              <Minimize2 size={36} className={styles.textSuccess} />
            ) : activeTab === "splitter" ? (
              <Scissors size={36} className={styles.textBlue} />
            ) : activeTab === "merger" ? (
              <Combine size={36} className={styles.textBlue} />
            ) : activeTab === "watermark" ? (
              <ShieldCheck size={36} className={styles.textSuccess} />
            ) : (
              <History size={36} className={styles.textMuted} />
            )
          }
          title={
            searchQuery
              ? `Tidak ada dokumen yang cocok dengan "${searchQuery}"`
              : activeTab === "converter"
                ? "Belum ada riwayat konversi dokumen"
                : activeTab === "compressor"
                  ? "Belum ada riwayat kompresi dokumen"
                  : activeTab === "splitter"
                    ? "Belum ada riwayat pemisahan dokumen"
                    : activeTab === "merger"
                      ? "Belum ada riwayat penggabungan dokumen"
                      : activeTab === "watermark"
                        ? "Belum ada riwayat watermark/keamanan dokumen"
                        : "Belum ada riwayat pemrosesan dokumen"
          }
          description={
            searchQuery
              ? "Coba gunakan kata kunci pencarian lain atau bersihkan kotak pencarian."
              : "Unggah dan proses dokumen Anda melalui modul alat yang tersedia."
          }
          actionText={
            searchQuery
              ? "Hapus Pencarian"
              : activeTab === "converter"
                ? "Buka Converter"
                : activeTab === "compressor"
                  ? "Buka Compressor"
                  : activeTab === "splitter"
                    ? "Buka Splitter"
                    : activeTab === "merger"
                      ? "Buka Merger"
                      : activeTab === "watermark"
                        ? "Buka Watermark"
                        : "Mulai Konversi"
          }
          actionHref={
            searchQuery
              ? undefined
              : activeTab === "converter"
                ? "/converter"
                : activeTab === "compressor"
                  ? "/compressor"
                  : activeTab === "splitter"
                    ? "/splitter"
                    : activeTab === "merger"
                      ? "/merger"
                      : activeTab === "watermark"
                        ? "/watermark"
                        : "/converter"
          }
          onActionClick={searchQuery ? () => setSearchQuery("") : undefined}
        />
      ) : (
        /* Data Table */
        <HistoryTable
          isAllSelected={isAllSelected}
          isSomeSelected={isSomeSelected}
          toggleSelectAll={toggleSelectAll}
          activeTab={activeTab}
          filteredDocs={filteredDocs}
          selectedIds={selectedIds}
          toggleSelect={toggleSelect}
          renaming={renaming}
          renameValue={renameValue}
          setRenameValue={setRenameValue}
          handleRenameSubmit={handleRenameSubmit}
          setRenaming={setRenaming}
          formatDate={formatDate}
          handleRenameStart={handleRenameStart}
          handleDelete={handleDelete}
          deletingId={deletingId}
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          loading={loading}
          handlePageChange={handlePageChange}
          handlePageSizeChange={handlePageSizeChange}
        />
      )}
    </ToolPage>
  );
}
