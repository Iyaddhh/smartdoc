"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { AdminAnalytics } from "@/lib/api/admin-types";

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const count = (value: number) => value.toLocaleString("id-ID");
/** Round up to a scale with four whole steps. */
function scaleFor(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((value) => value * 4 >= max) ?? Math.ceil(max / 4);
  return { step, top: step * 4 };
}

/** Daily processes as stacked columns. The numbers follow the pointer, a tap or the arrow keys; screen readers get them as a table. */
export default function ActivityChart({ data }: { data: AdminAnalytics }) {
  const [active, setActive] = useState<number | null>(null);
  const rows = data.series;
  if (!data.totals.process_total || !rows.length) return <p className="muted">Belum ada proses pada periode ini.</p>;
  const { step, top } = scaleFor(Math.max(...rows.map((row) => row.process_total)));
  const last = rows.length - 1;
  const ticks = [...new Set([0, 1, 2, 3, 4].map((part) => Math.round(part * last / 4)))];
  const height = (value: number) => `${value / top * 100}%`;
  const center = (index: number) => (index + 0.5) / rows.length * 100;
  // A period change can leave the marker outside the new range.
  const row = active === null ? undefined : rows[active];

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.floor((event.clientX - box.left) / box.width * rows.length))));
  }
  function move(event: KeyboardEvent) {
    const next = { ArrowLeft: (active ?? rows.length) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: last }[event.key];
    if (event.key === "Escape") setActive(null);
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(last, next)));
  }

  return <>
    <div className="columns">
      <div className="columns__scale" aria-hidden="true">{[4, 3, 2, 1, 0].map((index) => <span key={index}>{count(index * step)}</span>)}</div>
      <div className="columns__plot" tabIndex={0} role="group" aria-label={`Grafik proses per hari, ${day(rows[0].date)} sampai ${day(rows[last].date)}. Pakai panah kiri dan kanan untuk membaca tiap hari.`}
        onPointerMove={follow} onPointerDown={follow} onPointerLeave={(event) => { if (event.pointerType === "mouse") setActive(null); }} onKeyDown={move} onBlur={() => setActive(null)}>
        {rows.map((item, index) => <div key={item.date} className={`columns__day${index === active ? " is-active" : ""}`} aria-hidden="true">
          {item.process_failed > 0 && <i className="is-failed" style={{ height: height(item.process_failed) }} />}
          {item.process_succeeded > 0 && <i style={{ height: height(item.process_succeeded) }} />}
        </div>)}
        {row && <div className="columns__tip" aria-hidden="true" style={{ left: `clamp(76px, ${center(active!)}%, calc(100% - 76px))` }}>
          <span>{day(row.date)}</span><strong>{count(row.process_total)} proses</strong>
          <span><i />{count(row.process_succeeded)} berhasil</span><span><i className="is-failed" />{count(row.process_failed)} gagal</span>
          {row.process_total > row.process_succeeded + row.process_failed && <span>{count(row.process_total - row.process_succeeded - row.process_failed)} belum selesai</span>}
        </div>}
      </div>
      <div className="columns__dates" aria-hidden="true">{ticks.map((index) => <span key={index} style={{ left: `${center(index)}%` }} className={index === 0 ? "is-first" : index === last ? "is-last" : undefined}>{day(rows[index].date)}</span>)}</div>
    </div>
    <p className="sr-only" role="status">{row && `${day(row.date)}: ${count(row.process_total)} proses, ${count(row.process_succeeded)} berhasil, ${count(row.process_failed)} gagal`}</p>
    {/* The wrapper clips it: a table ignores the one-pixel height and would stretch the page. */}
    <div className="sr-only"><table><caption>Proses per hari</caption><thead><tr><th>Tanggal (UTC)</th><th>Proses</th><th>Berhasil</th><th>Gagal</th></tr></thead>
      <tbody>{rows.map((item) => <tr key={item.date}><td>{day(item.date)}</td><td>{item.process_total}</td><td>{item.process_succeeded}</td><td>{item.process_failed}</td></tr>)}</tbody></table></div>
  </>;
}
