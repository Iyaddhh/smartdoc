"use client";

import { useRef, useState, type DragEvent } from "react";
import { CircleAlert, Upload } from "lucide-react";
import FileSheet from "@/components/ui/FileSheet";
import { uploadLimits, validateUpload } from "@/lib/file-validation";

interface DropzoneProps {
  title: string; accept: string; guest: boolean; onFiles: (files: File[]) => void;
  multiple?: boolean; allowLargePptx?: boolean; disabled?: boolean; compact?: boolean;
}

const sheets = ["xlsx", "docx", "pdf", "pptx", "jpg"];
const formatNames: Record<string, string> = { ".pdf": "PDF", ".docx": "Word", ".xlsx": "Excel", ".pptx": "PowerPoint", ".jpg": "JPG", ".png": "PNG" };

function limitText(accept: string, guest: boolean, allowLargePptx = false) {
  const limits = uploadLimits(guest);
  const parts = [`dokumen ${limits.doc} MB`];
  if (accept.includes(".jpg")) parts.push(`gambar ${limits.image} MB`);
  if (allowLargePptx && accept.includes(".pptx")) parts.push(`PowerPoint ${limits.pptx} MB`);
  return `Paling besar ${parts.join(", ")}`;
}

/** Validates before handing files over, so a rejected file never replaces the current choice. */
export default function Dropzone({ title, accept, guest, onFiles, multiple = false, allowLargePptx = false, disabled = false, compact = false }: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const attempt = useRef(0);
  const [over, setOver] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const locked = disabled || checking;

  async function choose(files: File[]) {
    if (!files.length || locked) return;
    const current = ++attempt.current;
    setError("");
    if (files.length > 1 && !multiple) { setError("Pilih satu berkas saja."); return; }
    setChecking(true);
    const problems: string[] = [];
    const valid: File[] = [];
    for (const file of files) {
      const check = await validateUpload(file, { accept, allowLargePptx, guest });
      if (check.valid) valid.push(file); else problems.push(check.error || `Berkas "${file.name}" tidak bisa dipakai.`);
    }
    if (current !== attempt.current) return;
    setChecking(false);
    if (input.current) input.current.value = "";
    if (problems.length) setError(problems[0] + (problems.length > 1 ? ` ${problems.length - 1} berkas lain juga ditolak.` : ""));
    if (valid.length) onFiles(valid);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    void choose(Array.from(event.dataTransfer.files));
  }

  const formats = accept.split(",").map((item) => formatNames[item.trim()]).filter(Boolean).join(", ");
  const art = sheets.filter((type) => accept.includes(`.${type}`));
  return <div className={`dropzone${over ? " is-over" : ""}${error ? " is-error" : ""}${compact ? " dropzone--compact" : ""}`}
    onDragOver={(event) => { event.preventDefault(); if (!locked) setOver(true); }}
    onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }} onDrop={drop}
    // The button is the keyboard control; clicking anywhere else in the area is a shortcut to it.
    onClick={(event) => { if (!compact && !locked && !(event.target as Element).closest("button, input")) input.current?.click(); }}>
    {error ? <CircleAlert size={34} aria-hidden="true" /> : checking ? <span className="spinner" aria-hidden="true" />
      : !compact && <div className="dropzone__art" aria-hidden="true">{art.map((type) => <FileSheet key={type} name={type} width={type === "pdf" ? 88 : 70} />)}</div>}
    <h2>{over ? "Lepaskan di sini" : checking ? "Memeriksa berkas…" : error ? "Berkas belum bisa dipakai" : title}</h2>
    {error ? <p role="alert">{error}</p> : art.length > 1 && <p>{formats}</p>}
    <button type="button" className={`btn${error || compact ? " btn--soft" : ""}`} disabled={locked} onClick={() => input.current?.click()}><Upload size={18} aria-hidden="true" />{error ? "Pilih berkas lain" : "Pilih dari perangkat"}</button>
    <small>{!compact && <span className="only-wide">Bisa juga diseret ke sini. </span>}{limitText(accept, guest, allowLargePptx)}.</small>
    <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={title} accept={accept} multiple={multiple} disabled={locked}
      onChange={(event) => void choose(Array.from(event.target.files || []))} />
  </div>;
}
