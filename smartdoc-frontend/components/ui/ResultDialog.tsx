"use client";

import { useId, type ReactNode } from "react";
import Modal from "./Modal";
import StateArt, { type StateKind } from "./StateArt";

/** The outcome of an action, with the drawing of that state. */
export default function ResultDialog({ open, kind, title, children, actions, onClose }: {
  open: boolean; kind: Extract<StateKind, "done" | "failed" | "wait" | "mail">; title: string; children?: ReactNode; actions: ReactNode; onClose: () => void;
}) {
  const id = useId();
  return <Modal open={open} onClose={onClose} role={kind === "failed" ? "alertdialog" : undefined} aria-labelledby={id} aria-describedby={`${id}-text`}>
    <div className="dialog result-dialog">
      <StateArt kind={kind} width={kind === "mail" ? 124 : 104} />
      <h2 id={id}>{title}</h2>
      <div id={`${id}-text`} className="muted">{children}</div>
      <div className="dialog__actions">{actions}</div>
    </div>
  </Modal>;
}
