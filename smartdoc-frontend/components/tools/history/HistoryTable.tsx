"use client";
import DownloadLink from "@/components/DownloadLink";
import styles from "@/components/tools/tools.module.css";
import Pagination from "@/components/ui/Pagination";
import {
  DocumentItem,
  getDownloadUrl
} from "@/lib/api";
import { formatBytes } from "@/lib/format";
import {
  Check,
  Combine,
  Download,
  FileOutput,
  Minimize2,
  Pencil,
  Scissors,
  ShieldCheck,
  Trash2,
  TrendingDown,
  X
} from "lucide-react";
import type * as React from "react";
import { documentToolLabels } from "@/lib/document-tools";
import { RotateCw, ListOrdered, Loader2 } from "lucide-react";

type ActiveTab = "" | DocumentItem["feature"];

interface Props {
  isAllSelected: boolean;
  isSomeSelected: boolean;
  toggleSelectAll: () => void;
  activeTab: ActiveTab;
  filteredDocs: DocumentItem[];
  selectedIds: Set<string>;
  toggleSelect: (id: string) => void;
  renaming: string | null;
  renameValue: string;
  setRenameValue: React.Dispatch<React.SetStateAction<string>>;
  handleRenameSubmit: (docId: string) => Promise<void>;
  setRenaming: React.Dispatch<React.SetStateAction<string | null>>;
  formatDate: (iso: string) => string;
  handleRenameStart: (doc: DocumentItem) => void;
  handleDelete: (docId: string, name: string) => Promise<void>;
  deletingId: string | null;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  loading: boolean;
  handlePageChange: (newPage: number) => void;
  handlePageSizeChange: (newSize: number) => void;
}

export default function HistoryTable({ isAllSelected, isSomeSelected, toggleSelectAll, activeTab, filteredDocs, selectedIds, toggleSelect, renaming, renameValue, setRenameValue, handleRenameSubmit, setRenaming, formatDate, handleRenameStart, handleDelete, deletingId, page, totalPages, totalItems, pageSize, loading, handlePageChange, handlePageSizeChange }: Props) {
  return (<div className={`table-wrapper animate-fade-in ${styles.historyList}`}>
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" style={{ width: "42px", textAlign: "center" }}>
            <label className={styles.checkTarget}><input
              type="checkbox"
              checked={isAllSelected}
              ref={(input) => {
                if (input) {
                  input.indeterminate = isSomeSelected;
                }
              }}
              onChange={toggleSelectAll}
              className={styles.checkbox16}
              title={isAllSelected ? "Batal pilih semua" : "Pilih semua dokumen pada halaman ini"}
              aria-label="Pilih semua dokumen pada halaman ini"
            /><span className="mobile-only">Pilih semua</span></label>
          </th>
          <th role="columnheader">Nama Dokumen</th>
          {activeTab === "" && <th role="columnheader">Kategori</th>}
          {activeTab === "converter" && <th role="columnheader">Format Output</th>}
          {activeTab === "splitter" && <th role="columnheader">Tipe Hasil</th>}
          <th role="columnheader">Ukuran Semula</th>
          <th role="columnheader">Ukuran Hasil</th>
          {activeTab === "compressor" && <th role="columnheader">Efisiensi</th>}
          <th role="columnheader">Status</th>
          <th role="columnheader">Waktu Proses</th>
          <th role="columnheader" style={{ textAlign: "right" }}>Tindakan</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {filteredDocs.map((doc) => {
          const isSelected = selectedIds.has(doc.id);
          const displayName = doc.custom_name || doc.original_file || "—";
          const isCompressor = doc.feature === "compressor";
          const isConverter = doc.feature === "converter";
          const isSplitter = doc.feature === "splitter";
          const isMerger = doc.feature === "merger";
          const isWatermark = doc.feature === "watermark";

          const savings =
            doc.original_size && doc.output_size
              ? Math.round(((doc.original_size - doc.output_size) / doc.original_size) * 100)
              : null;

          return (
            <tr
              key={doc.id}
              role="row"
              data-renaming={renaming === doc.id || undefined}
              className={isSelected ? styles.selectedRow : undefined}
            >
              {/* Checkbox Column */}
              <td role="cell" data-cell="check" style={{ textAlign: "center" }}>
                <label className={styles.checkTarget}><input
                  type="checkbox"
                  aria-label={`Pilih dokumen ${displayName}`}
                  checked={isSelected}
                  onChange={() => toggleSelect(doc.id)}
                  className={styles.checkbox16}
                /></label>
              </td>

              {/* File Name */}
              <td role="cell" data-cell="name">
                {renaming === doc.id ? (
                  <div className={styles.row6}>
                    <input
                      className="input input--compact"
                      style={{ padding: "4px 8px" }}
                      aria-label={`Nama baru dokumen ${displayName}`}
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleRenameSubmit(doc.id)}
                      autoFocus
                    />
                    <button className="btn btn-primary btn-sm" onClick={() => handleRenameSubmit(doc.id)} title="Simpan">
                      <Check size={13} />
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => setRenaming(null)} title="Batal">
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <span className={styles.historyName}>
                      {displayName}
                    </span>
                    {doc.custom_name && doc.original_file && (
                      <span className={styles.captionMuted}>
                        Asli: {doc.original_file}
                      </span>
                    )}
                  </div>
                )}
              </td>

              {/* Category Column */}
              {activeTab === "" && (
                <td role="cell">
                  <span
                    className={`badge ${isConverter
                      ? "badge-processing"
                      : isCompressor
                        ? "badge-done"
                        : isSplitter
                          ? "badge-info"
                          : isMerger
                            ? "badge-processing"
                            : isWatermark
                              ? "badge-done"
                              : "badge-neutral"
                      }`}
                    style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    {isConverter && <FileOutput size={12} />}
                    {isCompressor && <Minimize2 size={12} />}
                    {isSplitter && <Scissors size={12} />}
                    {isMerger && <Combine size={12} />}
                    {isWatermark && <ShieldCheck size={12} />}
                    {doc.feature === "organizer" && <RotateCw size={12} />}
                    {doc.feature === "page_numbers" && <ListOrdered size={12} />}
                    {isConverter
                      ? "Converter"
                      : isCompressor
                        ? "Compressor"
                        : isSplitter
                          ? "Splitter"
                          : isMerger
                            ? "Merger"
                            : isWatermark
                              ? "Watermark"
                              : documentToolLabels[doc.feature] || "Dokumen"}
                  </span>
                </td>
              )}

              {/* Converter Format Column */}
              {activeTab === "converter" && (
                <td role="cell">
                  <span className={["badge badge-neutral", styles.text11].join(" ")}>
                    {doc.output_file?.split(".").pop()?.toUpperCase() || "PDF"}
                  </span>
                </td>
              )}

              {/* Splitter Output Type Column */}
              {activeTab === "splitter" && (
                <td role="cell">
                  <span className={["badge badge-info", styles.text11].join(" ")}>
                    {doc.output_file?.endsWith(".zip") ? "Arsip ZIP" : "Ekstrak Halaman"}
                  </span>
                </td>
              )}

              {/* Original Size */}
              <td role="cell" style={{ color: "var(--color-graphite)", whiteSpace: "nowrap" }}>
                {formatBytes(doc.original_size, "—")}
              </td>

              {/* Output Size */}
              <td role="cell" data-cell="output" style={{ whiteSpace: "nowrap" }}>
                {doc.output_size ? (
                  <span style={{ fontWeight: 500, color: isCompressor ? "var(--clr-success)" : "var(--color-midnight-ink)" }}>
                    {formatBytes(doc.output_size, "—")}
                  </span>
                ) : (
                  <span className={styles.textMuted}>—</span>
                )}
              </td>

              {/* Compressor Savings */}
              {activeTab === "compressor" && (
                <td role="cell">
                  {savings !== null && savings > 0 ? (
                    <span className="badge badge-done" style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                      <TrendingDown size={11} /> -{savings}%
                    </span>
                  ) : (
                    <span className={styles.text12Muted}>—</span>
                  )}
                </td>
              )}

              {/* Status */}
              <td role="cell" data-cell="status">
                <span
                  className={`badge ${doc.status === "done"
                    ? "badge-done"
                    : doc.status === "processing"
                      ? "badge-processing"
                      : "badge-failed"
                    }`}
                >
                  {doc.status === "done" ? "Selesai" : doc.status === "processing" ? "Memproses" : "Gagal"}
                </span>
              </td>

              {/* Created Date */}
              <td role="cell" data-cell="date" style={{ color: "var(--color-graphite)", fontSize: "var(--text-body-sm)", whiteSpace: "nowrap" }}>
                {formatDate(doc.created_at)}
              </td>

              {/* Actions */}
              <td role="cell" data-cell="actions" style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <div className={styles.inline6}>
                  {doc.status === "done" && (
                    <DownloadLink
                      href={getDownloadUrl(doc.id)}
                      download
                      title="Unduh Berkas Hasil"
                      aria-label={`Unduh hasil ${displayName}`}
                      className={["btn btn-secondary btn-sm", styles.iconAction, styles.iconActionAccent].join(" ")}
                    >
                      <Download size={13} />
                    </DownloadLink>
                  )}

                  <button
                    type="button"
                    className={["btn btn-secondary btn-sm", styles.iconAction].join(" ")}
                    onClick={() => handleRenameStart(doc)}
                    title="Ganti Nama"
                    aria-label={`Ganti nama ${displayName}`}
                  >
                    <Pencil size={13} />
                  </button>

                  <button
                    type="button"
                    className={["btn btn-secondary btn-sm", styles.iconAction, styles.iconActionDanger].join(" ")}
                    onClick={() => handleDelete(doc.id, displayName)}
                    disabled={deletingId === doc.id}
                    title="Hapus Dokumen"
                    aria-label={`Hapus ${displayName}`}
                    aria-busy={deletingId === doc.id}
                  >
                    {deletingId === doc.id ? (
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 size={13} />
                    )}
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>

    {/* Pagination Controls */}
    <Pagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} loading={loading} onPageChange={handlePageChange} onPageSizeChange={handlePageSizeChange} />
  </div>);
}
