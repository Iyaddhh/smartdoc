/** value null means the real percentage is unknown; the bar then moves without a number. */
export default function Progress({ value, label, small }: { value: number | null; label: string; small?: boolean }) {
  return <div className={`progress${small ? " progress--sm" : ""}${value === null ? " progress--loop" : ""}`} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? undefined} aria-valuetext={value === null ? "Persentase belum tersedia" : `${value}%`}>
    <i key={value === null ? "loop" : "value"} style={value === null ? undefined : { width: `${value}%` }} />
  </div>;
}
