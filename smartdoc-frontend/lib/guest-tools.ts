export const guestTools = [
  { id: "converter", name: "Konversi", href: "/konversi" },
  { id: "compressor", name: "Kompresi", href: "/kompresi" },
  { id: "splitter", name: "Pisah halaman", href: "/pisah-halaman" },
  { id: "merger", name: "Gabung berkas", href: "/gabung-berkas" },
  { id: "watermark", name: "Watermark & sandi", href: "/watermark-sandi" },
  { id: "organizer", name: "Atur halaman PDF", href: "/atur-halaman" },
  { id: "page_numbers", name: "Nomor halaman", href: "/nomor-halaman" },
] as const;

export type GuestToolId = typeof guestTools[number]["id"];
export type StandardGuestToolId = Exclude<GuestToolId, "organizer" | "page_numbers">;

export const guestToolCapabilities: Record<GuestToolId, readonly string[]> = {
  converter: ["PDF → DOCX", "PDF → JPG", "PDF → PNG", "DOCX → PDF", "XLSX → PDF", "PPTX → PDF", "JPG/PNG → PDF"],
  compressor: ["PDF", "DOCX", "XLSX", "PPTX", "JPG/PNG"],
  splitter: ["PDF & DOCX", "Rentang halaman", "Per halaman", "Per bagian"],
  merger: ["PDF, Office & gambar", "Gabung ke PDF", "Sisip halaman"],
  watermark: ["PDF & DOCX", "Watermark teks", "Sandi PDF"],
  organizer: ["PDF", "Susun ulang", "Putar 90°"],
  page_numbers: ["PDF", "Posisi nomor", "Nomor awal"],
};
