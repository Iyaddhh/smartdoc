import type { SupportStatus } from "@/lib/api/support";

export type SupportAction = { label: string; target: SupportStatus; primary?: boolean };
export type SupportWorkflow = { title: string; description: string; actions: SupportAction[] };

export function supportWorkflow(admin: boolean, status: SupportStatus): SupportWorkflow {
  if (status === "force_closed") return { title: "Ditutup paksa oleh Admin", description: "Percakapan ditutup dan tiket tidak bisa dibuka lagi.", actions: [] };
  if (admin) {
    if (status === "todo") return { title: "Menunggu dikerjakan", description: "Mulai kerjakan supaya pelapor tahu tiketnya sedang ditangani.", actions: [{ label: "Mulai kerjakan", target: "in_progress", primary: true }] };
    if (status === "in_progress") return { title: "Sedang dikerjakan", description: "Kalau sudah beres, minta pelapor memeriksa hasilnya.", actions: [{ label: "Ajukan review", target: "in_review", primary: true }] };
    if (status === "in_review") return { title: "Menunggu pelapor", description: "Pelapor akan menyetujui hasilnya atau meminta perbaikan.", actions: [] };
    return { title: "Sudah selesai", description: "Pelapor masih bisa membuka tiket ini kembali.", actions: [] };
  }
  if (status === "in_review") return { title: "Apakah masalahnya sudah beres?", description: "Tim SmartDoc menunggu jawaban Anda. Kalau belum, jelaskan juga di percakapan.", actions: [{ label: "Ya, selesai", target: "done", primary: true }, { label: "Perlu perbaikan", target: "in_progress" }] };
  if (status === "done") return { title: "Tiket ini sudah selesai", description: "Kalau masalahnya muncul lagi, buka kembali.", actions: [{ label: "Buka kembali tiket", target: "in_progress" }] };
  return status === "todo" ? { title: "Tiket sudah diterima", description: "Menunggu dikerjakan tim SmartDoc.", actions: [] }
    : { title: "Sedang dikerjakan", description: "Setelah beres, Anda diminta memeriksa hasilnya.", actions: [] };
}

export const supportAdminAction = (status: SupportStatus): "delete" | "force_close" =>
  status === "done" || status === "force_closed" ? "delete" : "force_close";
