import { useId } from "react";
import type { AdminAnalytics } from "@/lib/api/admin-types";

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
/** Round up to a scale with four whole steps. */
function scaleFor(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((value) => value * 4 >= max) ?? Math.ceil(max / 4);
  return { step, top: step * 4 };
}

export default function ActivityChart({ data }: { data: AdminAnalytics }) {
  const id = useId();
  const rows = data.series;
  if (!data.totals.process_total) return <p className="muted">Belum ada proses pada periode ini.</p>;
  const { step, top } = scaleFor(Math.max(...rows.map((row) => row.process_total)));
  const x = (index: number) => 46 + index * 838 / Math.max(1, rows.length - 1);
  const y = (value: number) => 196 - value * 176 / top;
  const line = (field: "process_total" | "process_failed") => rows.map((row, index) => `${x(index).toFixed(1)},${y(row[field]).toFixed(1)}`).join(" ");
  return <>
    <div className="chart-legend"><span><i />Semua proses</span><span><i className="is-failed" />Gagal</span></div>
    <svg className="chart" viewBox="0 0 900 230" role="img" aria-labelledby={id}>
      <title id={id}>{`Proses per hari, ${day(data.period.from)} sampai ${day(data.period.to)}. Rincian ada pada tabel angka.`}</title>
      <defs><linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--blue)" stopOpacity=".22" /><stop offset="1" stopColor="var(--blue)" stopOpacity="0" /></linearGradient></defs>
      {[0, 1, 2, 3, 4].map((index) => <g key={index}><line x1="46" x2="884" y1={y(index * step)} y2={y(index * step)} stroke="var(--line)" /><text x="36" y={y(index * step) + 5} textAnchor="end">{index * step}</text></g>)}
      <polygon points={`46,196 ${line("process_total")} 884,196`} fill={`url(#${id}f)`} />
      <polyline points={line("process_total")} fill="none" stroke="var(--blue)" strokeWidth="3" strokeLinejoin="round" />
      <polyline points={line("process_failed")} fill="none" stroke="var(--bad)" strokeWidth="3" strokeDasharray="6 5" strokeLinejoin="round" />
      <text x="46" y="222">{day(rows[0].date)}</text><text x="884" y="222" textAnchor="end">{day(rows[rows.length - 1].date)}</text>
    </svg>
    <details className="chart-table"><summary>Tampilkan angka per hari</summary><div className="table-scroll"><table className="table"><thead><tr><th>Tanggal (UTC)</th><th className="right">Proses</th><th className="right">Berhasil</th><th className="right">Gagal</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.date}><td>{day(row.date)}</td><td className="right">{row.process_total}</td><td className="right">{row.process_succeeded}</td><td className="right">{row.process_failed}</td></tr>)}</tbody></table></div></details>
  </>;
}
