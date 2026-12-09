import Link from "next/link";

export default function ProcessRecovery({ onRefresh }: { onRefresh?: () => void }) {
  return <section className="card" role="status" aria-label="Pemulihan status proses">
    <h3>Status proses belum dapat dipastikan</h3>
    <p>Proses mungkin masih berjalan. Periksa status atau riwayat sebelum memulai proses baru.</p>
    <div className="workspace-actions">
      {onRefresh && <button type="button" className="btn btn-secondary" onClick={onRefresh}>Periksa status lagi</button>}
      <Link className="btn btn-secondary" href="/riwayat-dokumen">Buka riwayat dokumen</Link>
    </div>
  </section>;
}
