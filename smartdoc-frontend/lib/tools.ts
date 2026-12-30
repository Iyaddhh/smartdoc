/** One definition of the document tools for the public site, the workspace and administration. */
export const tools = [
  { id: "converter", name: "Konversi", summary: "PDF ke Word atau gambar, dan Office atau gambar ke PDF.", hint: "PDF, Word, Excel, PowerPoint, gambar", guestHref: "/konversi", accountHref: "/converter" },
  { id: "compressor", name: "Kompresi", summary: "Perkecil berkas supaya mudah dikirim.", hint: "Supaya mudah dikirim", guestHref: "/kompresi", accountHref: "/compressor" },
  { id: "merger", name: "Gabung berkas", summary: "Satukan beberapa berkas jadi satu PDF.", hint: "Urutkan atau sisipkan", guestHref: "/gabung-berkas", accountHref: "/merger" },
  { id: "splitter", name: "Pisah halaman", summary: "Ambil halaman yang perlu saja.", hint: "Ambil yang perlu saja", guestHref: "/pisah-halaman", accountHref: "/splitter" },
  { id: "organizer", name: "Atur halaman", summary: "Susun ulang dan putar halaman PDF.", hint: "Susun ulang dan putar", guestHref: "/atur-halaman", accountHref: "/organizer" },
  { id: "page_numbers", name: "Nomor halaman", summary: "Pilih posisi dan nomor awal.", hint: "Pilih posisi dan nomor awal", guestHref: "/nomor-halaman", accountHref: "/page-numbers" },
  { id: "watermark", name: "Watermark & sandi", summary: "Beri tanda air atau kunci dengan sandi.", hint: "Beri tanda atau kunci", guestHref: "/watermark-sandi", accountHref: "/watermark" },
] as const;

export type ToolId = (typeof tools)[number]["id"];
export type PdfPageTool = Extract<ToolId, "organizer" | "page_numbers">;

export function findTool(id: ToolId) {
  return tools.find((tool) => tool.id === id)!;
}

/** Label for a stored feature code; older records may carry codes that no longer have a page. */
export function toolName(feature: string): string {
  return tools.find((tool) => tool.id === feature)?.name ?? "Lainnya";
}
