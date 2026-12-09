import type { SupportKind, SupportStatus } from "@/lib/api/support";
import styles from "./support.module.css";
export const statusLabels: Record<SupportStatus,string> = {todo:"To Do",in_progress:"In Progress",in_review:"In Review",done:"Done",force_closed:"Ditutup paksa"};
export const kindLabels: Record<SupportKind,string> = {issue:"Kendala",question:"Pertanyaan",feedback:"Saran"};
export const time = (value: string) => new Date(value).toLocaleString("id-ID");
const statusStyles: Record<SupportStatus,string> = {todo:styles.statusTodo,in_progress:"badge-processing",in_review:styles.statusReview,done:"badge-done",force_closed:styles.statusClosed};
export function Status({value}:{value:SupportStatus}) { return <span className={`badge ${statusStyles[value]}`}>{statusLabels[value]}</span>; }
export function SupportError({message}:{message:string}) { return message ? <p role="alert" className="guest-error">{message}</p> : null; }
