"use client";
import styles from "@/components/tools/tools.module.css";
import {
  DocumentItem
} from "@/lib/api";
import { Loader2,
  CheckSquare,
  Download,
  Trash2,
  X
} from "lucide-react";

interface Props {
  selectedIds: Set<string>;
  toggleSelectAll: () => void;
  isAllSelected: boolean;
  filteredDocs: DocumentItem[];
  handleBatchDownload: () => Promise<void>;
  isBatchDownloading: boolean;
  handleBatchDelete: () => Promise<void>;
  isBatchDeleting: boolean;
}

export default function HistoryBatchActions({ selectedIds, toggleSelectAll, isAllSelected, filteredDocs, handleBatchDownload, isBatchDownloading, handleBatchDelete, isBatchDeleting }: Props) {
  return (<div
    className="animate-fade-in"
    style={{
      position: "sticky",
      top: "16px",
      zIndex: 30,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: "12px",
      padding: "12px 20px",
      borderRadius: "var(--radius-cards)",
      background: "var(--color-midnight-ink)",
      color: "var(--color-canvas-white)",
      boxShadow: "none",
    }}
  >
    <div className={styles.row10}>
      <div
        style={{
          width: "24px",
          height: "24px",
          borderRadius: "50%",
          background: "var(--color-electric-blue)",
          color: "var(--color-canvas-white)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "var(--text-body-sm)",
          fontWeight: 500,
        }}
      >
        {selectedIds.size}
      </div>
      <span style={{ fontSize: "var(--text-body-sm)", fontWeight: 500 }}>
        <strong>{selectedIds.size}</strong> berkas dokumen dipilih
      </span>
    </div>

    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
      <button
        type="button"
        className={["btn btn-secondary btn-sm", styles.batchInverse].join(" ")}
        onClick={toggleSelectAll}
      >
        {isAllSelected ? (
          <>
            <X size={13} /> Batal Pilih Semua
          </>
        ) : (
          <>
            <CheckSquare size={13} /> Pilih Semua ({filteredDocs.length})
          </>
        )}
      </button>

      <button
        type="button"
        className={["btn btn-primary btn-sm", styles.batchPrimary].join(" ")}
        onClick={handleBatchDownload}
        disabled={isBatchDownloading}
      >
        {isBatchDownloading ? (
          <>
            <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Mengemas ZIP...
          </>
        ) : (
          <>
            <Download size={14} /> Unduh Terpilih ({selectedIds.size})
          </>
        )}
      </button>

      <button
        type="button"
        className={["btn btn-sm", styles.batchDanger].join(" ")}
        onClick={handleBatchDelete}
        disabled={isBatchDeleting}
      >
        {isBatchDeleting ? (
          <>
            <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Menghapus...
          </>
        ) : (
          <>
            <Trash2 size={14} /> Hapus Terpilih ({selectedIds.size})
          </>
        )}
      </button>
    </div>
  </div>);
}
