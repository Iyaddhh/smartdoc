import type { ToolId } from "./tools";

/** Short steps and notes, used by the guide dialog and the first screen of every tool. */
export const toolGuides: Record<ToolId, { steps: string[]; notes: string[] }> = {
  converter: { steps: ["Pilih satu PDF, Word, Excel, atau PowerPoint. Untuk gambar, Anda bisa memilih beberapa sekaligus.", "Pilih format hasilnya.", "Jalankan, lalu unduh."], notes: ["PDF beberapa halaman yang diubah ke gambar menjadi satu ZIP.", "Tata letak yang rumit bisa sedikit berubah saat PDF diubah ke Word."] },
  compressor: { steps: ["Pilih berkas yang ingin diperkecil.", "Jalankan. Tingkat kompresi dipilih otomatis sesuai jenis berkas.", "Bandingkan ukurannya, lalu unduh."], notes: ["Kalau hasilnya tidak lebih kecil, berkas asli yang dipakai.", "Gambar di dalam PowerPoint dioptimalkan. Warna atau detailnya bisa sedikit berubah, tetapi semua slide, teks, dan catatan dipertahankan."] },
  merger: { steps: ["Pilih cara menggabung: urutkan beberapa berkas, atau sisipkan satu dokumen ke dokumen lain.", "Atur urutan atau posisi sisipannya.", "Jalankan, lalu unduh satu PDF."], notes: ["Word, Excel, PowerPoint, dan gambar otomatis menjadi halaman PDF."] },
  splitter: { steps: ["Pilih satu PDF atau Word.", "Ketuk halaman yang mau diambil, atau tulis nomornya. Anda juga bisa memecah semua halaman.", "Pilih format hasil, lalu unduh."], notes: ["Hasil lebih dari satu berkas dikemas dalam ZIP."] },
  organizer: { steps: ["Pilih satu PDF.", "Tarik halaman untuk memindahkannya, dan putar yang miring.", "Simpan susunan baru, lalu unduh."], notes: ["Semua halaman tetap ada. Alat ini tidak menghapus halaman."] },
  page_numbers: { steps: ["Pilih satu PDF.", "Tentukan posisi dan nomor awalnya.", "Jalankan, lalu unduh."], notes: ["Nomor bisa menutupi isi yang ada di posisi itu. Periksa hasilnya sebelum dipakai."] },
  watermark: { steps: ["Pilih satu PDF atau Word.", "Atur teks watermark, kunci dengan sandi, atau keduanya.", "Terapkan, lalu unduh PDF-nya."], notes: ["Simpan sandinya baik-baik. SmartDoc tidak menyimpan dan tidak bisa memulihkannya."] },
};
