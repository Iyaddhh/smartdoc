import type { SupportKind, SupportStatus } from "@/lib/api/support";

export const statusLabels: Record<SupportStatus, string> = { todo: "To Do", in_progress: "In Progress", in_review: "In Review", done: "Done", force_closed: "Ditutup paksa" };
export const kindLabels: Record<SupportKind, string> = { issue: "Kendala", question: "Pertanyaan", feedback: "Saran" };
const tones: Record<SupportStatus, string> = { todo: "", in_progress: " badge--blue", in_review: " badge--amber", done: " badge--green", force_closed: " badge--red" };

export function Status({ value }: { value: SupportStatus }) {
  return <span className={`badge${tones[value]}`}>{statusLabels[value]}</span>;
}
