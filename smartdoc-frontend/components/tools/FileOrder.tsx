"use client";

import { X } from "lucide-react";
import SortableList from "@/components/ui/SortableList";
import { formatBytes } from "@/lib/format";
import FileLine from "./FileLine";

const keys = new WeakMap<File, string>();
let nextKey = 0;
function keyOf(file: File) {
  if (!keys.has(file)) keys.set(file, `file-${++nextKey}`);
  return keys.get(file)!;
}

export default function FileOrder({ files, onChange, disabled }: { files: File[]; onChange: (files: File[]) => void; disabled?: boolean }) {
  return <SortableList files={files} disabled={disabled} onReorder={onChange} getLabel={(file) => file.name} getKey={keyOf}
    renderItem={(file) => <FileLine name={file.name} detail={formatBytes(file.size)} />}
    renderActions={(file, index) => <button type="button" className="icon-btn" disabled={disabled} aria-label={`Hapus ${file.name} dari daftar`} onClick={() => onChange(files.filter((_, position) => position !== index))}><X size={19} aria-hidden="true" /></button>} />;
}
