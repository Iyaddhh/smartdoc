"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { useClientReady } from "@/hooks/useClientReady";
import { lockModalScroll } from "@/lib/modal-lifecycle";
import styles from "./modal.module.css";

type Props = Omit<ComponentProps<"dialog">, "open" | "onClose" | "onCancel"> & {
  open: boolean;
  onClose?: () => void;
};

function controlsIn(dialog: HTMLDialogElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, iframe, [tabindex]"))
    .filter((node) => node.tabIndex >= 0 && !node.matches(":disabled, [inert], [inert] *, [data-modal-focus-guard]") && node.getClientRects().length && getComputedStyle(node).visibility !== "hidden");
}

// Native showModal supplies focus containment and makes the background inert.
export default function Modal({ open, onClose, children, className, onClick, onKeyDown, ...props }: Props) {
  const ready = useClientReady();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !ready || !dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    const unlock = lockModalScroll(document);
    (dialog.querySelector<HTMLElement>("[data-modal-autofocus]") || controlsIn(dialog)[0] || dialog).focus();
    return () => {
      dialog.close();
      unlock();
      if (trigger?.isConnected && !trigger.matches(":disabled, [inert] *") && trigger.getClientRects().length) {
        trigger.focus();
      }
      if (!document.activeElement || document.activeElement === document.body || dialog.contains(document.activeElement)) {
        const fallback = document.querySelector<HTMLElement>("main h1, .main-content h1");
        if (fallback) {
          fallback.tabIndex = -1;
          fallback.focus({ preventScroll: true });
        }
      }
    };
  }, [open, ready]);
  if (!ready) return null;
  return createPortal(<dialog {...props} ref={ref} aria-modal="true"
    className={`${styles.dialog}${className ? ` ${className}` : ""}`}
    onCancel={(event) => { event.preventDefault(); onClose?.(); }}
    onKeyDown={(event) => {
      onKeyDown?.(event);
      if (event.defaultPrevented || event.key !== "Tab" || !event.currentTarget.contains(event.target as Node)) return;
      const controls = controlsIn(event.currentTarget);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || document.activeElement === ref.current || (!event.shiftKey && document.activeElement === last) || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }}
    onClick={(event) => { onClick?.(event); if (!event.defaultPrevented && event.target === event.currentTarget) onClose?.(); }}>
    <span tabIndex={0} data-modal-focus-guard className={styles.focusGuard} onFocus={() => {
      const dialog = ref.current;
      if (dialog) (controlsIn(dialog).at(-1) || dialog).focus();
    }} />
    {children}
    <span tabIndex={0} data-modal-focus-guard className={styles.focusGuard} onFocus={() => {
      const dialog = ref.current;
      if (dialog) (controlsIn(dialog)[0] || dialog).focus();
    }} />
  </dialog>, document.body);
}
