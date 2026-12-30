"use client";

import { GripVertical } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

interface Props<T> {
  files: T[];
  disabled?: boolean;
  onReorder: (files: T[]) => void;
  getLabel: (item: T) => string;
  getKey: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  renderActions: (item: T, index: number) => ReactNode;
  label?: string;
  layout?: "list" | "grid";
}

interface Session<T> {
  source: T[];
  order: T[];
  file: T;
  pointer?: { id: number; x: number; y: number };
  moved: boolean;
}

/** In a grid the closest tile is the drop position, also when the pointer is in a gap. */
function nearest(tiles: HTMLElement[], x: number, y: number) {
  const distances = tiles.map((tile) => {
    const box = tile.getBoundingClientRect();
    return Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2));
  });
  return distances.indexOf(Math.min(...distances));
}

/** Draft locally; commit once so moving a row does not repeatedly upload its preview. */
export default function SortableList<T>({ files, disabled = false, onReorder, getLabel, getKey, renderItem, renderActions, label = "Urutan berkas", layout = "list" }: Props<T>) {
  const instructions = useId();
  const list = useRef<HTMLOListElement>(null);
  const session = useRef<Session<T> | null>(null);
  const [draft, setDraft] = useState<Session<T> | null>(null);
  const [message, setMessage] = useState("");
  // A source/disabled transition permanently discards the draft, including after unlock.
  if (draft && (draft.source !== files || disabled)) setDraft(null);
  useEffect(() => {
    const current = session.current;
    if (current && (current.source !== files || disabled)) {
      session.current = null;
      if (current.pointer && list.current?.hasPointerCapture(current.pointer.id)) {
        list.current.releasePointerCapture(current.pointer.id);
      }
    }
  }, [files, disabled]);
  const active = !disabled && draft?.source === files ? draft : null;
  const order = active?.order ?? files;

  function focusHandle(index: number) {
    const previousFocus = document.activeElement;
    requestAnimationFrame(() => {
      if (session.current) return;
      // Do not override a focus change the user made after dropping a row.
      if (document.activeElement !== previousFocus && document.activeElement !== document.body) return;
      list.current?.querySelector<HTMLButtonElement>(`[data-file-position="${index}"] [data-sort-handle]`)?.focus({ preventScroll: true });
    });
  }

  function release(current: Session<T> | null) {
    if (current?.pointer && list.current?.hasPointerCapture(current.pointer.id)) {
      list.current.releasePointerCapture(current.pointer.id);
    }
  }

  function cancel(restoreFocus = true) {
    const current = session.current;
    session.current = null;
    setDraft(null);
    release(current);
    if (current && current.source === files && !disabled && restoreFocus) {
      setMessage("Pengaturan urutan dibatalkan.");
      focusHandle(files.indexOf(current.file));
    }
  }

  function currentSession() {
    const current = session.current;
    if (current && (current.source !== files || disabled)) {
      cancel(false);
      return null;
    }
    return current;
  }

  function move(target: number) {
    const current = currentSession();
    if (!current) return;
    const index = current.order.indexOf(current.file);
    target = Math.max(0, Math.min(current.order.length - 1, target));
    if (index === target) return;
    const next = [...current.order];
    next.splice(index, 1);
    next.splice(target, 0, current.file);
    session.current = { ...current, order: next, moved: true };
    setDraft(session.current);
    setMessage(`${getLabel(current.file)}, posisi ${target + 1} dari ${files.length}.`);
  }

  function commit() {
    const current = currentSession();
    if (!current) return;
    session.current = null;
    setDraft(null);
    release(current);
    if (current.order.some((file, index) => file !== files[index])) onReorder(current.order);
    const index = current.order.indexOf(current.file);
    setMessage(`${getLabel(current.file)} ditempatkan pada posisi ${index + 1} dari ${files.length}.`);
    focusHandle(index);
  }

  function startKeyboard(file: T) {
    if (disabled || files.length < 2) return;
    const current = currentSession();
    if (current?.file === file && !current.pointer) { commit(); return; }
    cancel(false);
    session.current = { source: files, order: files, file, moved: false };
    setDraft(session.current);
    setMessage(`${getLabel(file)} dipilih. Gunakan panah untuk mengatur posisi, Enter untuk menyimpan, Escape untuk membatalkan.`);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, file: T) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      startKeyboard(file);
      return;
    }
    const current = currentSession();
    if (!current || current.pointer || current.file !== file) return;
    const index = current.order.indexOf(file);
    const targets: Record<string, number> = { ArrowUp: index - 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: files.length - 1 };
    if (event.key in targets) {
      event.preventDefault();
      move(targets[event.key]);
    }
  }

  function startPointer(event: PointerEvent<HTMLButtonElement>, file: T) {
    if (disabled || files.length < 2 || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    cancel(false);
    event.currentTarget.focus({ preventScroll: true });
    session.current = { source: files, order: files, file, moved: false,
      pointer: { id: event.pointerId, x: event.clientX, y: event.clientY } };
    list.current?.setPointerCapture(event.pointerId);
  }

  function drag(event: PointerEvent<HTMLOListElement>) {
    const current = currentSession();
    if (!current?.pointer || current.pointer.id !== event.pointerId) return;
    if (!current.moved && Math.hypot(event.clientX - current.pointer.x, event.clientY - current.pointer.y) < 6) return;
    event.preventDefault();
    if (!current.moved) {
      session.current = { ...current, moved: true };
      setDraft(session.current);
    }
    const rows = Array.from(list.current?.querySelectorAll<HTMLLIElement>("[data-file-position]") ?? []);
    const target = layout === "list" ? rows.findIndex(row => event.clientY < row.getBoundingClientRect().bottom) : nearest(rows, event.clientX, event.clientY);
    move(target < 0 ? files.length - 1 : target);
    if (event.clientY < 48) window.scrollBy(0, -12);
    if (event.clientY > window.innerHeight - 48) window.scrollBy(0, 12);
  }

  const handle = (file: T, index: number) => <button type="button" className="sort-handle" data-sort-handle disabled={disabled || files.length < 2}
          aria-label={`Atur urutan ${getLabel(file)}, posisi ${index + 1} dari ${files.length}`}
          aria-describedby={instructions} aria-pressed={active?.file === file}
          onPointerDown={event => startPointer(event, file)}
          onKeyDown={event => handleKey(event, file)}
          onClick={event => { if (event.detail === 0) startKeyboard(file); }}>
          <GripVertical size={18} aria-hidden="true" /><span>{layout === "list" ? index + 1 : null}</span>
        </button>;

  return <div>
    <span id={instructions} className="sr-only">Tekan Spasi atau Enter untuk memilih item, panah atau Home/End untuk posisi, Enter untuk menyimpan dan Escape untuk membatalkan.</span>
    <ol ref={list} className={layout === "grid" ? "sort-grid" : "sort-list"} data-file-order-list aria-label={label}
      onPointerMove={drag}
      onPointerUp={event => {
        const current = currentSession();
        if (current?.pointer?.id === event.pointerId) {
          if (current.moved) commit(); else cancel(false);
        }
      }}
      onPointerCancel={() => cancel()}
      onLostPointerCapture={() => { if (session.current?.pointer) cancel(); }}
      onKeyDown={event => {
        if (event.key === "Escape" && session.current) { event.preventDefault(); cancel(); }
        if (event.key === "Tab" && session.current) cancel(false);
      }}>
      {order.map((file, index) => <li key={getKey(file)} data-file-position={index}
        className={active?.file === file ? "is-active" : undefined}>
        {layout === "grid" ? <>
          {renderItem(file, index)}
          <div className="sort-grid__tools">{handle(file, index)}{renderActions(file, files.indexOf(file))}</div>
        </> : <>{handle(file, index)}{renderItem(file, index)}{renderActions(file, files.indexOf(file))}</>}
      </li>)}
    </ol>
    {files.length > 1 && <p className="sort-help">Tarik pegangan untuk mengubah urutan. Dengan keyboard: Spasi, lalu panah.</p>}
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{message}</div>
  </div>;
}
