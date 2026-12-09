"use client";

import { X } from "lucide-react";
import SortableList from "@/components/SortableList";
import { formatBytes } from "@/lib/format";
import styles from "./SortableFileList.module.css";

interface Props {
  files: File[];
  disabled?: boolean;
  onReorder: (files: File[]) => void;
  onRemove: (index: number) => void;
}

export default function SortableFileList({ files, disabled = false, onReorder, onRemove }: Props) {
  return <SortableList files={files} disabled={disabled} onReorder={onReorder}
    getLabel={file => file.name} getKey={file => `${file.name}-${files.indexOf(file)}`}
    renderItem={file => <span className={styles.file}><span className={styles.name}>{file.name}</span><small>{formatBytes(file.size)}</small></span>}
    renderActions={(file, index) => <button type="button" className={styles.remove} disabled={disabled} aria-label={`Hapus ${file.name}`}
      onClick={() => onRemove(index)}><X size={16} aria-hidden="true" /></button>} />;
}
