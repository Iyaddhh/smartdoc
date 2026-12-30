const palette: Record<string, string> = {
  pdf: "var(--file-pdf)", doc: "var(--file-doc)", docx: "var(--file-doc)", xls: "var(--file-xls)", xlsx: "var(--file-xls)",
  ppt: "var(--file-ppt)", pptx: "var(--file-ppt)", jpg: "var(--file-img)", jpeg: "var(--file-img)", png: "var(--file-img)", zip: "var(--file-zip)",
};

export function fileExtension(name: string | null | undefined) {
  return /\.([a-z0-9]{1,5})$/i.exec(name || "")?.[1].toLowerCase() || "";
}

/** Paper sheet coloured by file type. Decorative: the file name next to it carries the meaning. */
export default function FileSheet({ name, width = 36, className = "" }: { name: string; width?: number; className?: string }) {
  const extension = fileExtension(name) || name.toLowerCase();
  const label = extension.toUpperCase().slice(0, 4);
  return <svg className={`sheet ${className}`} width={width} height={Math.round(width * 76 / 60)} viewBox="0 0 60 76" aria-hidden="true" style={{ color: palette[extension] || "var(--ink-2)" }}>
    <path d="M6 0h36l18 18v52a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6z" fill="currentColor" />
    <path d="M42 0l18 18H46a4 4 0 0 1-4-4z" fill="#fff" fillOpacity=".45" />
    <text x="8" y="66" fill="#fff" fontSize={label.length > 3 ? 14 : 18} fontWeight="700">{label}</text>
  </svg>;
}
