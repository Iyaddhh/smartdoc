/** FR-11 chaining: which private tools can continue from a temporary result, by output format. */
export const chainTargets = [
  { tool: "compressor", href: "/compressor", label: "Kompresi", formats: ["pdf", "docx", "xlsx", "pptx", "jpg", "jpeg", "png"] },
  { tool: "watermark", href: "/watermark", label: "Watermark & sandi", formats: ["pdf", "docx"] },
  { tool: "organizer", href: "/organizer", label: "Atur halaman PDF", formats: ["pdf"] },
  { tool: "page_numbers", href: "/page-numbers", label: "Nomor halaman", formats: ["pdf"] },
] as const;

export type ChainTarget = (typeof chainTargets)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function resultFormat(fileName: string | null | undefined): string {
  const match = /\.([a-z0-9]+)$/i.exec(fileName || "");
  return match ? match[1].toLowerCase() : "";
}

export function chainTargetsFor(fileName: string | null | undefined, currentPath = ""): ChainTarget[] {
  const format = resultFormat(fileName);
  if (!format || format === "zip") return [];
  return chainTargets.filter((target) => (target.formats as readonly string[]).includes(format) && target.href !== currentPath);
}

export function chainHref(target: ChainTarget, documentId: string): string {
  return `${target.href}?source=${encodeURIComponent(documentId)}`;
}

/** Accept only a single well-formed UUID from the query string; anything else means "no source". */
export function readSourceParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" && UUID.test(value) ? value.toLowerCase() : null;
}
