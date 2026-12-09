export const documentToolLabels = {
  converter: "Konversi", compressor: "Kompresi", splitter: "Pisah halaman", merger: "Gabung berkas", watermark: "Watermark & sandi",
  organizer: "Atur halaman PDF", page_numbers: "Nomor halaman",
} as const;
export type DocumentTool = keyof typeof documentToolLabels;
