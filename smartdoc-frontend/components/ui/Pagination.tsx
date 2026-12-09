"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { pageNumbers } from "@/lib/pagination";

export default function Pagination({ page, totalPages, totalItems, pageSize, loading = false, onPageChange, onPageSizeChange }: {
  page: number; totalPages: number; totalItems: number; pageSize: number; loading?: boolean;
  onPageChange: (page: number) => void; onPageSizeChange: (size: number) => void;
}) {
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  return <div className="pagination-bar">
    <div className="pagination-info">
      <span>Menampilkan <strong>{start}</strong>–<strong>{end}</strong> dari <strong>{totalItems}</strong> dokumen</span>
      <div className="pagination-page-size"><span>Tampilkan:</span>
        <select className="pagination-select" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} aria-label="Pilih jumlah dokumen per halaman">
          {[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size} per halaman</option>)}
        </select>
      </div>
    </div>
    <div className="pagination-controls">
      <button type="button" className="pagination-btn" onClick={() => onPageChange(1)} disabled={page <= 1 || loading} title="Halaman Pertama" aria-label="Halaman Pertama"><ChevronsLeft size={14} /></button>
      <button type="button" className="pagination-btn" onClick={() => onPageChange(page - 1)} disabled={page <= 1 || loading} title="Halaman Sebelumnya" aria-label="Halaman Sebelumnya"><ChevronLeft size={14} /></button>
      {pageNumbers(page, totalPages).map((number, index) => number === "..."
        ? <span key={`ellipsis-${index}`} className="pagination-ellipsis">…</span>
        : <button type="button" key={`page-${number}`} className={`pagination-btn ${page === number ? "active" : ""}`} aria-current={page === number ? "page" : undefined} onClick={() => onPageChange(number)} disabled={loading}>{number}</button>)}
      <button type="button" className="pagination-btn" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages || loading} title="Halaman Berikutnya" aria-label="Halaman Berikutnya"><ChevronRight size={14} /></button>
      <button type="button" className="pagination-btn" onClick={() => onPageChange(totalPages)} disabled={page >= totalPages || loading} title="Halaman Terakhir" aria-label="Halaman Terakhir"><ChevronsRight size={14} /></button>
    </div>
  </div>;
}
