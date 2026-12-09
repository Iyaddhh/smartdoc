"use client";
import styles from "@/components/tools/tools.module.css";
import { formatBytes } from "@/lib/format";

export interface HistoryQuotaValue {
  used_bytes: number;
  limit_bytes: number;
}

/** FR-12: pemakaian kuota Riwayat Dokumen dari API, tanpa persentase buatan. */
export default function HistoryQuota({ quota }: { quota: HistoryQuotaValue | null }) {
  if (!quota || !Number.isFinite(quota.used_bytes) || !(quota.limit_bytes > 0)) return null;
  const full = quota.used_bytes >= quota.limit_bytes;
  return (
    <p className={styles.notice} role="status" aria-live="polite">
      Kuota riwayat: <strong>{formatBytes(quota.used_bytes)}</strong> dari {formatBytes(quota.limit_bytes)} terpakai.
      {full
        ? " Kuota penuh — proses baru ditolak sampai Anda menghapus riwayat lama atau hasil mencapai akhir masa berlaku."
        : " Hasil kedaluwarsa atau yang dihapus tidak lagi dihitung."}
    </p>
  );
}
