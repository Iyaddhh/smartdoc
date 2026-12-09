import type { SupportStatus } from "@/lib/api/support";

export type SupportAction = { label: string; target: SupportStatus; primary?: boolean };
export type SupportWorkflow = { description: string; actions: SupportAction[] };

export function supportWorkflow(admin: boolean, status: SupportStatus): SupportWorkflow {
  if (status === "force_closed") return { description: "Tiket ditutup paksa oleh Admin. Percakapan ditutup dan tiket tidak dapat dibuka kembali.", actions: [] };
  if (admin) {
    if (status === "todo") return { description: "Tiket menunggu dikerjakan. Mulai kerjakan untuk memindahkannya ke In Progress.", actions: [{ label: "Mulai kerjakan", target: "in_progress", primary: true }] };
    if (status === "in_progress") return { description: "Setelah pekerjaan selesai, ajukan hasil untuk ditinjau customer.", actions: [{ label: "Ajukan review", target: "in_review", primary: true }] };
    if (status === "in_review") return { description: "Menunggu customer menyetujui hasil atau meminta perbaikan.", actions: [] };
    return { description: "Tiket selesai. Customer dapat membukanya kembali jika masih memerlukan bantuan.", actions: [] };
  }
  if (status === "in_review") return { description: "Tinjau hasil dari Admin. Setujui jika sudah sesuai, atau minta perbaikan dan jelaskan melalui percakapan.", actions: [{ label: "Setujui & selesaikan", target: "done", primary: true }, { label: "Perlu perbaikan", target: "in_progress" }] };
  if (status === "done") return { description: "Tiket selesai. Buka kembali jika masih memerlukan bantuan.", actions: [{ label: "Buka kembali tiket", target: "in_progress" }] };
  return { description: status === "todo" ? "Tiket sudah diterima dan menunggu dikerjakan Admin." : "Admin sedang mengerjakan tiket Anda. Hasil akan diajukan untuk Anda tinjau.", actions: [] };
}

export const supportAdminAction = (status: SupportStatus): "delete" | "force_close" =>
  status === "done" || status === "force_closed" ? "delete" : "force_close";
