"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** Shared by history, tickets and administration. Page size is optional. */
export default function Pagination({ page, totalItems, pageSize, noun = "data", loading = false, onPageChange, onPageSizeChange }: {
  page: number; totalItems: number; pageSize: number; noun?: string; loading?: boolean;
  onPageChange: (page: number) => void; onPageSizeChange?: (size: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  return <nav className="pager" aria-label="Navigasi halaman">
    <span className="muted">{start} sampai {end} dari {totalItems} {noun}</span>
    <div className="row">
      {onPageSizeChange && <select className="input" value={pageSize} disabled={loading} onChange={(event) => onPageSizeChange(Number(event.target.value))} aria-label="Jumlah per halaman">
        {[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size} per halaman</option>)}
      </select>}
      <button type="button" className="icon-btn" onClick={() => onPageChange(page - 1)} disabled={page <= 1 || loading} aria-label="Halaman sebelumnya"><ChevronLeft size={20} aria-hidden="true" /></button>
      <strong aria-current="page">{page} dari {totalPages}</strong>
      <button type="button" className="icon-btn" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages || loading} aria-label="Halaman berikutnya"><ChevronRight size={20} aria-hidden="true" /></button>
    </div>
  </nav>;
}
