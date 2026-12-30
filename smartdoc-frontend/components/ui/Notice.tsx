import type { ReactNode } from "react";
import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";

export type Tone = "ok" | "info" | "warn" | "bad";
export const toneIcons = { ok: CheckCircle2, info: Info, warn: TriangleAlert, bad: CircleAlert };

export default function Notice({ tone = "info", title, children, actions }: { tone?: Tone; title?: string; children?: ReactNode; actions?: ReactNode }) {
  const Icon = toneIcons[tone];
  return <div className={`notice notice--${tone}`} role={tone === "bad" ? "alert" : "status"}>
    <Icon size={21} aria-hidden="true" />
    <div>{title && <strong>{title}</strong>}{children}</div>
    {actions && <div className="notice__actions">{actions}</div>}
  </div>;
}

export function ErrorText({ children, id }: { children: ReactNode; id?: string }) {
  return children ? <p className="error-text" role="alert" id={id}><CircleAlert size={18} aria-hidden="true" /><span>{children}</span></p> : null;
}
