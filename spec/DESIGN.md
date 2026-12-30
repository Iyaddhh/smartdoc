# SmartDoc - Pedoman Desain

Diperbarui: 30 Desember 2026 (T-198). Dokumen ini menggantikan design system sebelumnya. Scope produk ada di [PRD](PRD.md), struktur komponen di [ARCHITECTURE](ARCHITECTURE.md), pekerjaan di [task.md](task.md).

## Arah

SmartDoc terasa seperti meja kerja dokumen: tenang, rapi, tidak kaku. Tiga ide menyatukan seluruh layar, dari beranda sampai Admin:

1. **Lembar kertas.** Sudut terlipat muncul di logo, ikon berkas, gambar alat dan gambar keadaan.
2. **Warna mengikuti jenis berkas.** PDF merah, Word biru, Excel hijau, PowerPoint oranye, gambar ungu, ZIP biru utama. Warna ini hanya dipakai untuk berkas dan gambar alat, bukan untuk status.
3. **Satu judul, satu ketebalan.** Judul memakai 700 dari awal sampai akhir; tidak mencampur kata tipis dan tebal dalam satu judul. Penekanan datang dari ukuran, jarak dan gambar. Isi 400, label 500 atau 600.

Bahasa antarmuka Indonesia, kalimat pendek, huruf besar hanya di awal. Nama alat sama di semua tempat: Konversi, Kompresi, Pisah halaman, Gabung berkas, Atur halaman, Nomor halaman, Watermark & sandi. Status tiket tetap To Do, In Progress, In Review, Done dan Ditutup paksa sesuai keputusan pengguna.

## Logo

Tanda: huruf D dari selembar kertas dengan sudut kiri atas terlipat dan dua baris teks, gradasi biru. Nama: "SmartDoc" memakai Outfit 600. Sumbernya `components/ui/Logo.tsx` dan `app/icon.svg`; ikon tab memakai tanda saja.

## Token

Nilai acuan ada di `app/tokens.css`. Komponen memakai token, bukan nilai lepas. Pengecualian: warna watermark pilihan pengguna, tombol Google, email, dan halaman error global.

| Kelompok | Token utama |
| --- | --- |
| Tinta | `--ink` `#14213d`, `--ink-2` `#51607a` (teks sekunder), `--ink-3` `#5f6d86` (placeholder) |
| Permukaan | `--paper` putih, `--desk` `#eef3fc`, `--desk-2` `#d9e3f4` (area pratinjau), `--line` `#e0e7f2`, `--line-strong` `#8794ab` (batas kolom isian) |
| Biru utama | `--blue` `#2349d8`, `--blue-dark` `#1b34b0`, `--blue-soft` `#e0e7ff` |
| Berkas | `--file-pdf` `#d23b3b`, `--file-doc` `#2f6fdb`, `--file-xls` `#1c8a57`, `--file-ppt` `#d9712a`, `--file-img` `#7a55c7` |
| Status | `--ok` `#127a48`, `--bad` `#b3123f`, `--warn` `#93530a`, masing-masing dengan latar dan teks |
| Gradasi | `--grad-sky` (latar halaman), `--grad-app` (latar workspace), `--grad-blue` (tombol utama), `--grad-bar` (progres) |
| Radius | 12px isian, 18px kotak kecil, 24px panel, pil untuk tombol dan chip |

Gradasi dipakai untuk latar, tombol utama, progres dan gambar alat. Area baca (daftar, tabel, formulir) tetap putih. Bayangan hanya dipakai elemen yang melayang: pemberitahuan, header publik dan gambar berkas pada hero. Hero beranda berisi judul, satu kalimat pendek dan tombol ke semua alat. Di bawah hero dan pada halaman Semua alat, ketujuh alat berupa kartu biru muda yang seragam; warna hanya ada pada gambarnya, dengan bayangan dan tombol panah: tiga alat utama lebih besar, empat lainnya lebih kecil (dua kolom di HP). Halaman masuk, daftar dan password memakai latar yang sama dengan hero; di layar lebar masuk dan daftar menampilkan tiga manfaat akun dan gambar berkas di samping formulir, di HP hanya formulir. Halaman-halaman ini tidak memakai footer. Formulirnya berbentuk lembar kertas dengan sudut terlipat dan kop berisi logo; pada halaman masuk pengguna, logo menggantikan judul yang terlihat (judul tetap ada untuk pembaca layar). Latar hero beranda berlapis: cahaya warna lembut, titik halus dan lembaran kertas tembus pandang yang bergerak pelan di layar lebar dan diam di HP; gerakan berhenti bila pengguna memilih reduced motion.

Huruf: Plus Jakarta Sans untuk seluruh UI, Outfit hanya untuk nama logo. Keduanya di-host sendiri lewat `next/font`; browser tidak menghubungi Google Fonts. Ukuran isi 15-16px; isian formulir 16px.

## Tata letak

| Bagian | Pedoman |
| --- | --- |
| Publik | Header melayang berbentuk pil: ujung membulat, berjarak dari tepi layar, latar kaca tembus pandang, dan tetap di atas saat halaman digeser; "Semua alat" berbingkai dengan ikon dan "Masuk" memakai tombol utama biru dengan ikon, keduanya mendapat garis tegas, cincin lembut dan sedikit terangkat saat disentuh kursor, isi maksimum 1.168px, footer satu baris |
| Modal hasil | Di tengah layar: gambar status (`StateArt` done, failed, wait atau mail), judul, satu kalimat, dan tombol. Hasil proses dokumen menawarkan Unduh hasil dan Lihat hasil; kegagalan proses menawarkan Proses ulang dan Ubah pilihan |
| Dashboard Admin | Kartu di atas latar tenang, tanpa lembar tunggal. Urutan: yang perlu ditangani (tiket belum dikerjakan, proses gagal, proses berjalan) dengan tautan, grafik batang harian berhasil/gagal, tingkat berhasil, pengguna, peringkat alat, status tiket. Ikon berwarna peringatan hanya bila angkanya lebih dari nol. Angka tiap batang muncul saat disentuh kursor, diketuk, atau dengan panah keyboard; tabel angkanya hanya untuk pembaca layar |
| Akun dan Admin | Latar satu warna biru sangat muda tanpa gradasi maupun hiasan; warna hanya dari gambar berkas dan tombol. Navigasi berupa bilah putih melayang di kiri: 228px dengan nama menu lengkap di samping ikon, dan 92px dengan nama pendek di bawah ikon pada lebar 769-1100px; di HP menjadi bilah di bawah layar dan header berisi logo serta avatar. Judul halaman berada di atas latar, isinya di lembar putih setinggi isinya. Sudut pada halaman kerja lebih tegas daripada halaman publik: lembar 16px, kartu 14px, bilah 18px, isian 10px. Di HP bilah bawah disembunyikan selama berkas sedang disiapkan atau diproses agar tidak menutupi tombol utama |
| Alat, sebelum memilih berkas | Area pilih berkas di kiri dengan gambar jenis berkas yang diterima alat tersebut; seluruh areanya bisa diklik. Kanan: langkah singkat alat. Satu kolom sampai 1020px |
| Alat | Dua kolom: pratinjau di kiri, panel pilihan 360-392px di kanan. Di bawah 960px menjadi satu kolom |
| HP (maks. 768px) | Bilah bawah berisi paling banyak lima tujuan; Admin menampilkan empat menu utama dan "Lainnya" untuk Layanan, Audit, Batas, Profil dan Keluar. Tombol utama alat menempel di bawah layar |

Tidak ada geser horizontal halaman pada 320px. Target sentuh minimal 44px di HP. Tabel lebar berubah menjadi daftar di HP.

## Komponen

- **Tombol**: utama (gradasi biru), sekunder (biru muda), terang (putih di atas gradasi), bahaya (`--bad`). Tinggi 46px, atau 40px untuk versi kecil. Satu tombol utama per area. Saat bekerja menampilkan spinner dan tetap terkunci.
- **Pilihan**: radio berbentuk kotak dengan keterangan, segmented untuk dua sampai tiga pilihan, sakelar untuk nyala/mati, chip untuk filter dan contoh teks.
- **Kotak dialog**: seluruh konfirmasi memakai `ConfirmDialog`; `window.confirm` tidak dipakai. Judul menyebut objeknya, tombol menyebut tindakannya, Batal menjadi fokus awal untuk tindakan merusak.
- **Gambar keadaan** (`StateArt`): mengunggah, diproses, selesai, gagal, belum pasti, kosong, tidak ditemukan, terkunci.
- **Pemberitahuan singkat**: kanan bawah, di HP selebar layar dengan margin 16px; maksimum tiga; berhenti menghitung saat disorot atau difokus.

## Keadaan

| Keadaan | Aturan |
| --- | --- |
| Mengunggah | Persen dan ukuran berasal dari byte yang benar-benar terkirim. Tombol Batalkan unggahan tersedia hanya sampai unggahan selesai |
| Diproses | Persen hanya dari API. Tanpa angka valid, bar bergerak tanpa persen. Timer hanya durasi, bukan dasar persen |
| Selesai | Hanya bila hasil benar-benar tersedia. Menampilkan nama, ukuran, unduh, dan untuk akun batas waktu serta lanjutan ke alat lain |
| Gagal | Sebab yang aman dan langkah berikutnya: Proses ulang atau Ganti berkas. Berkas dan pilihan dipertahankan |
| Belum pasti | Dibedakan dari gagal. Menawarkan Periksa status lagi atau Buka riwayat, tanpa proses ulang otomatis |
| Memuat | Kerangka untuk daftar, spinner dengan teks untuk tindakan |
| Kosong | Penjelasan pendek dan satu tindakan; tidak tampil saat memuat atau gagal |

Status selalu memakai ikon dan teks, tidak hanya warna, karena merah dan hijau juga dipakai untuk jenis berkas. Animasi berhenti pada `prefers-reduced-motion`.

## Halaman

- **Beranda** langsung menampilkan pilihan alat. Pengguna memilih alat dulu, lalu berkas. Konversi, Kompresi dan Gabung tampil besar; empat alat lain sebagai baris. Di bawahnya ajakan akun untuk pengunjung tanpa sesi.
- **Alat** memakai tampilan yang sama untuk tamu dan akun. Yang berbeda hanya batas ukuran, riwayat, preset, kompres banyak berkas dan lanjutan hasil.
- **Beranda akun** berisi sapaan, semua alat, dan empat hasil terakhir dengan tombol unduh serta pemakaian kuota.
- **Riwayat** berupa cari, filter dengan jumlah, dan daftar dengan sisa waktu unduh. Kartu jumlah per alat dihapus karena angkanya sama dengan filter. Aksi: unduh, ganti nama, hapus, serta pilih banyak untuk ZIP atau hapus.
- **Bantuan**: percakapan memakai gelembung; Admin di kiri dan pelapor di kanan, juga saat Admin membaca. Pertanyaan "Apakah masalahnya sudah beres?" tampil pada In Review.
- **Admin** memakai kerangka, tabel, formulir dan dialog yang sama. Grafik memiliki garis gagal putus-putus dan tabel angka.
- **Akun**: kartu formulir di atas gradasi. Daftar hanya meminta email dan persetujuan; password dibuat setelah tautan dibuka.
- **Error** 403/404/500/503: gambar keadaan, satu judul, satu penjelasan, tindakan yang relevan. Tetap terbaca tanpa layout utama.

## Aksesibilitas

- Setiap kontrol punya nama; tombol ikon memakai `aria-label`. Fokus keyboard berupa garis biru 3px dengan jarak.
- Dialog dan menu HP memakai native dialog: fokus masuk, tertahan, dan kembali ke pemicu; Escape menutup kecuali saat proses berjalan.
- Pengurutan berkas dan halaman bisa dengan mouse, sentuh dan keyboard (Spasi/Enter, panah, Home/End, Escape).
- Kontras teks minimal 4,5:1 dan kontrol 3:1.

## Email autentikasi (T-192)

Email verifikasi dan reset password dikirim sebagai `multipart/alternative`: bagian teks polos berisi isi yang sama dan HTML bermerek. HTML memakai layout tabel lebar maksimum 560px dengan CSS inline, latar `#e6eeff`, kartu putih radius 20px, teks `#14213d`, teks sekunder `#51607a`, font sistem, serta tombol utama biru `#2349d8` berteks putih (tinggi sentuh minimal 44px). Tanpa gambar eksternal, pelacak, atau JavaScript; nama "SmartDoc" tampil sebagai teks.

| Bagian | Verifikasi email | Reset password |
| --- | --- | --- |
| Subjek | Verifikasi email akun SmartDoc Anda | Atur ulang password SmartDoc |
| Judul | Verifikasi alamat email Anda | Permintaan atur ulang password |
| Isi | Terima kasih telah mendaftar; tombol mengaktifkan akun | Ada permintaan atur ulang password untuk akun yang memakai alamat ini |
| Tombol | Verifikasi email | Atur ulang password |
| Keamanan | Bila tidak merasa mendaftar, abaikan; akun tidak aktif tanpa verifikasi | Bila tidak meminta, abaikan; password tidak berubah |

Semua email menyebut masa berlaku tautan 30 menit dan sekali pakai, menampilkan URL lengkap sebagai cadangan bila tombol tidak berfungsi, dan footer "Email ini dikirim otomatis oleh SmartDoc. Mohon tidak membalas email ini." dengan tautan situs dari `FRONTEND_URL`. URL dan alamat di-escape pada HTML; isi tidak memuat token selain di dalam tautan.

## Batas verifikasi

Pemeriksaan layar dan token tidak menggantikan audit pembaca layar, sentuh dan beban; itu tetap T-052, T-053 dan T-055.
