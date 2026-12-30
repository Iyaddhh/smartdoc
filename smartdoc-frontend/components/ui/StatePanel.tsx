import type { ReactNode } from "react";
import StateArt, { type StateKind } from "./StateArt";

/** Empty, failed, waiting and finished views share one composition. */
export default function StatePanel({ kind, title, children, actions, role }: {
  kind: StateKind; title: string; children?: ReactNode; actions?: ReactNode; role?: "status" | "alert";
}) {
  return <div className="state" role={role}>
    <StateArt kind={kind} />
    <h2>{title}</h2>
    {children}
    {actions && <div className="row">{actions}</div>}
  </div>;
}
