export function formatBytes(bytes: number | null | undefined, empty = "0 B"): string {
  if (!bytes || !Number.isFinite(bytes) || bytes < 0) return empty;
  if (bytes < 1024) return `${bytes} B`;
  const megabytes = bytes / (1024 * 1024);
  const value = megabytes < 1 ? bytes / 1024 : megabytes;
  return `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })} ${megabytes < 1 ? "KB" : "MB"}`;
}

export function dateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function dateOnly(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

/** Rounded time left before a stored result expires, or null when it already has. */
export function timeLeft(value: string, now = Date.now()): { text: string; soon: boolean } | null {
  const minutes = Math.floor((new Date(value).getTime() - now) / 60_000);
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  return { soon: hours < 6, text: hours < 1 ? `${minutes} menit lagi` : hours < 48 ? `${hours} jam lagi` : `${Math.floor(hours / 24)} hari lagi` };
}
