# SmartDoc - Pedoman Desain

Diperbarui: 9 November 2026. Dokumen ini mengatur tampilan dan interaksi SmartDoc berdasarkan stylesheet dan komponen pada working tree. Scope produk ada di [PRD](PRD.md), struktur komponen di [ARCHITECTURE](ARCHITECTURE.md), dan pekerjaan UI yang belum selesai di [task.md](task.md). Pemeriksaan source tidak menggantikan browser/accessibility testing.

## Pedoman visual SmartDoc

### Fokus tools (2 Desember 2026)

Dokumen Saya, folder, detail/pratinjau dokumen tersimpan, kalender, pengingat dan kuota storage dihapus ([FR-04](PRD.md#fr-04--penyimpanan-dokumen-dihapus), [FR-05](PRD.md#fr-05--tugas-event-kalender-dan-pengingat-dihapus)). Sidebar User berisi Dashboard, Profil & pengaturan, Alat Dokumen, Riwayat Dokumen dan Pusat Bantuan. Dashboard memakai PageHeading berisi sapaan, action primary Riwayat dokumen, dan panel Tools dokumen dengan grid pintasan yang sudah ada; tanpa kartu statistik, pengingat atau polling. Panel hasil tools privat hanya menjelaskan hasil sementara dan masa berlakunya, tanpa opsi simpan ke workspace.

### Badge kemampuan tools Guest

Setiap kartu katalog publik menampilkan daftar badge setelah deskripsi; halaman tool menampilkan daftar yang sama di bawah judul, sebelum form. Konversi menampilkan PDF → DOCX/JPG/PNG sebagai badge terpisah, DOCX/XLSX/PPTX → PDF sebagai badge terpisah, serta JPG/PNG → PDF. Kompresi menampilkan PDF, DOCX, XLSX, PPTX dan JPG/PNG. Pisah halaman merangkum input PDF/DOCX, rentang halaman, per halaman dan per bagian. Gabung berkas merangkum input PDF/Office/gambar, gabung ke PDF dan sisip halaman. Watermark & sandi merangkum input PDF/DOCX, watermark teks dan sandi PDF.

Badge memakai primitive `badge badge-neutral` dengan varian compact: background putih, border Ash 1px, teks Graphite, typography caption 11px/regular, padding vertikal 2px dan horizontal 6px, radius input 6px serta gap 4px. Seluruh nilai mengacu pada tokens design system; tidak ada shadow atau fill abu-abu. Daftar membungkus pada layar sempit tanpa terpotong atau menyebabkan page overflow pada 320px. Badge tidak menjadi tombol dan tidak menambah tab stop; daftar memiliki label kemampuan, serta menjadi bagian deskripsi aksesibel tautan kartu. Data label dipusatkan agar katalog dan halaman tool konsisten. Acceptance criteria: seluruh tools memiliki badge sesuai dukungan aktual, arah konversi tidak menyiratkan format tambahan, tautan kartu tetap dapat dioperasikan dengan keyboard, dan badge tetap terlihat sebelum unggah.

### Pengaturan halaman PDF Guest

Katalog menambahkan Atur halaman PDF (badge PDF, Susun ulang, Putar 90°) dan Nomor halaman (badge PDF, Posisi nomor, Nomor awal), memakai card/badge netral yang sama. Keduanya mengikuti PublicShell, heading, uploader, form/hasil dan processing states Guest. Atur halaman menampilkan daftar thumbnail beserta nomor halaman asal dan posisi hasil; pegangan drag mendukung mouse/touch dan keyboard Space/Enter, ArrowUp/Down/Home/End serta Escape untuk batal. Tiap baris memiliki Putar 90° dan sudut saat ini; toolbar menyediakan putar semua dan reset susunan/rotasi. Tidak ada kontrol hapus/duplikat halaman. Area selain pegangan tetap dapat digulir. Jika thumbnail hanya tersedia untuk sebagian halaman, seluruh halaman tetap ditampilkan dengan placeholder bernomor.

Nomor halaman menyediakan select posisi berlabel (atas/bawah × kiri/tengah/kanan), input nomor awal dan contoh urutan. Teks singkat menjelaskan kemungkinan menimpa isi. Field/action mengikuti tokens dan target 44px mobile, membungkus pada 320px; preview, loading, retry, input error, unknown submission dan unduhan mengikuti pola Guest. Info privasi ringkas di dekat setiap uploader menyatakan penghapusan salinan server sesudah hasil dikirim; panel hasil mengingatkan pengguna mengunduh sebelum reset/navigasi. Tidak mengklaim pemrosesan sepenuhnya di perangkat atau penghapusan seketika saat crash.

Tombol Ganti PDF tetap tersedia ketika preview tertunda/gagal, membatalkan pemakaian respons lama dan mengosongkan form untuk unggahan baru. Tombol dikunci selama validasi berkas atau submission; proses engine preview yang sudah diterima server tetap menyelesaikan cleanup sementara.

Pemulihan fokus setelah drop/cancel sorting tidak boleh mengambil fokus dari sesi sorting baru yang sudah dimulai, termasuk ketika tombol ditekan cepat sebelum animation frame berikutnya.

### Pusat bantuan MVP

Detail Admin dan setiap kartu tiket pada daftar Admin menyediakan tombol Aksi berbentuk ikon pena (Pencil) tanpa teks visual, dengan accessible name/title Aksi tiket dan target 44px, yang membuka shared Modal dengan pilihan kontekstual: Tutup paksa untuk tiket aktif, atau Hapus permanen untuk Done/Ditutup paksa. Tidak ada pilihan hapus biasa/soft delete. Setiap pilihan menuju konfirmasi di dialog yang sama, menampilkan nomor tiket dan dampak pada percakapan; Batal menjadi fokus awal. Hapus permanen memakai gaya danger dari tokens desain. Saat pending, tutup/submit/tindakan workflow dan composer dikunci; error dekat kontrol dialog, konflik/outcome unknown meminta pemeriksaan ulang. Sukses hapus dari detail kembali ke antrean Admin; dari daftar tetap di daftar dan memperbarui hasil/filter/pagination. Jika tiket terakhir pada halaman dihapus, kembali satu halaman agar antrean tidak tampak kosong palsu. User tidak melihat tombol ini. Ditutup paksa memakai badge merah lembut dengan label eksplisit pada kedua role, filter yang sama dan composer ditutup tanpa tombol reopen; Done tetap mengikuti persetujuan/reopen customer yang tersedia.

Warna status memakai tokens design system: To Do memakai Paper Mist/Steel dengan border Ash, In Progress memakai badge-processing biru, In Review memakai Yellow Tint (#fef9c3) dengan teks warning gelap dan border Ash, dan Done memakai badge-done hijau. Yellow Tint tersedia sebagai token `--color-yellow-tint`; teks memakai `--clr-warning` yang sudah ada. Kontras teks badge minimal 4,5:1. Warna diterapkan konsisten pada badge daftar/detail User dan Admin; label teks selalu terlihat. Filter/select tetap memakai field standar dengan label status yang sama.

Status tiket memakai label persis To Do, In Progress, In Review dan Done secara konsisten pada badge daftar/detail serta pilihan filter User/Admin. Jenis kendala/pertanyaan/saran serta waktu pembaruan tetap terpisah dari status. Dropdown perubahan status diganti tombol kontekstual: Admin melihat Mulai kerjakan pada To Do dan Ajukan review pada In Progress; pada In Review menunggu customer dan pada Done hanya membaca hasil. Customer melihat Setujui & selesaikan serta Perlu perbaikan pada In Review, dan Buka kembali tiket pada Done. State lain menjelaskan bahwa tiket menunggu/sedang dikerjakan Admin. Warna status tetap mengikuti tokens di atas, termasuk In Review kuning. Ditutup paksa mengikuti ekstensi administratif di atas. Tidak menambah board/kanban atau assignment.

Balasan percakapan tidak memindahkan status; petunjuk form menjelaskan pemisahan ini. Tombol workflow memakai guard bersama pengiriman balasan: disabled ketika loading/busy/outcome belum pasti, double submit dicegah, konflik 409 atau status outcome unknown mewajibkan reload sebelum tindakan berikutnya. Customer dapat menjelaskan perbaikan melalui percakapan tanpa field wajib tambahan. Aksi customer menyelesaikan tiket memakai label Setujui & selesaikan yang eksplisit; tidak ada auto-Done. Tombol membungkus pada 320px dengan target 44px mobile; status sukses/error dan riwayat tetap terlihat.

Sidebar User menambahkan Pusat Bantuan dan Admin menambahkan Bantuan & Feedback, dengan badge jumlah tiket belum dibaca (99+ untuk angka besar). Halaman memakai PageHeading, field/toolbar/cards/pagination dan tokens yang sudah ada. Daftar menampilkan nomor, judul, jenis, status, waktu pembaruan dan penanda belum dibaca; Admin juga melihat pengirim. Tombol Buat tiket berada bersama action header daftar User/customer dan membuka modal berjudul Buat tiket bantuan; form memakai label judul/jenis/pesan, petunjuk batas dan larangan mengirim password/token. Admin hanya menangani tiket dan tidak memiliki pemicu/form ini. Detail memiliki breadcrumb kembali, metadata, bubble percakapan kronologis, waktu, tombol pesan sebelumnya dan composer balasan yang menyatu pada panel Percakapan; kontrol workflow tetap pada panel status. Tidak ada bagian atau disclosure Riwayat status pada detail kedua role; event backend tetap disimpan.

Bubble Admin selalu rata kiri (Paper Mist, teks Graphite, border Ash), pelapor/customer selalu rata kanan (Info background, teks Graphite, Info border), termasuk ketika Admin membaca pesannya sendiri. Arah memakai author role, bukan mine; mine hanya menambahkan Anda pada label Admin/Pelapor. Lebar bubble mengikuti isi dengan maksimum 84%/680px, 94% pada layar kecil; radius 12px dengan sudut bawah dekat sisi pengirim 4px. Label peran kecil di atas isi dan timestamp di kanan bawah. Isi tetap teks React, mempertahankan newline dan membungkus URL/kata panjang tanpa overflow.

Composer berada di bawah daftar pesan dalam panel yang sama, dipisahkan border atas tipis. Heading Balas tiket dan card form terpisah dihilangkan. Textarea berlabel aksesibel Pesan balasan memiliki placeholder Tulis balasan…, rows 2, newline standar, batas 5.000 dan petunjuk keamanan ringkas. Tombol Kirim balasan memakai primary hitam dan ikon Send; pada mobile teks tombol boleh disembunyikan dengan accessible name tetap dan target 44px. Tombol kosong/whitespace, busy dan loading dikunci; retry outcome unknown tetap memakai nonce/isi yang sama. Done/Ditutup paksa menampilkan keterangan percakapan ditutup; retry pesan yang hasilnya belum pasti tetap tersedia. Pagination dan alur baca/scroll halaman yang tersedia dipertahankan, tanpa menggeser fokus saat refresh.

Aksi utama workflow (Mulai kerjakan, Ajukan review, Setujui & selesaikan) memakai primitive `ui-button--primary` dengan fill hitam; Perlu perbaikan dan Buka kembali tiket memakai tombol sekunder standar.

Error pengiriman balasan ditampilkan langsung pada composer agar terlihat bersama draft dan tombol retry; error tindakan status tetap pada area status halaman. Pemisahan error tidak mengubah payload/nonce atau keputusan workflow.

Modal buat tiket memakai shared Modal: fokus awal pada Judul, Tab/Shift+Tab tetap dalam dialog, body scroll terkunci dan fokus kembali ke tombol Buat tiket saat ditutup. Tombol ikon tutup bernama, tombol Tutup, Escape dan backdrop menutup dialog saat tidak mengirim. Draft dan error/nonce outcome unknown dipertahankan ketika ditutup/buka ulang; tidak ada penyimpanan browser permanen. Saat mengirim, tutup dan submit ganda diblokir. Keberhasilan menutup dialog, membersihkan draft dan menuju detail tiket. Panel maksimal 560px, muat pada 320px, body form dapat digulir pada layar pendek, action/fields mobile minimal 44px. Daftar/filter tetap di belakang modal dan tidak interaktif saat dialog terbuka.

Read error berbeda dari empty, draft dan mutation error dipertahankan saat refresh/polling. Mutasi memakai synchronous guard; retry pengiriman dengan nonce sama mempertahankan isi sampai hasil pasti, perubahan payload diblokir pada outcome unknown sampai retry terselesaikan. Status konflik meminta muat ulang; tindakan tidak diulang otomatis. Badge gagal dimuat tidak menampilkan nol palsu; retry/focus/refresh berikutnya dapat memulihkan. Field/action mengikuti target mobile 44px, desktop/mobile tidak overflow, status tidak dibedakan dengan warna saja, dan hasil kirim memakai live status.

### Audit keamanan Admin P2

Halaman audit memakai filter berlabel waktu sejak/sampai (UTC), UUID aktor/target, aksi dan hasil; tombol Terapkan mereset halaman ke satu, Reset mengembalikan seluruh event. Field mengikuti primitive workspace dan membungkus pada mobile. Setiap event menampilkan label aksi, berhasil/gagal beserta alasan aman, waktu, correlation ID, aktor/target opsional dan status/kuota sebelum/sesudah bila tersedia. Nilai tidak tersedia ditampilkan sebagai tanda pisah; riwayat lama tidak mengarang snapshot. Loading/error/retry/pagination mengikuti shared Admin resource. Empty state membedakan hasil filter kosong dari kegagalan baca.

Heading desktop berukuran 28px; heading mobile 24px, action target 44px, dan teks form 16px. Card memakai radius 12px dan padding 16px; field 6px dan action button 8px. Inter digunakan untuk body dan heading kecil; Satoshi memakai fallback Inter/system. Card putih memiliki border Ash 1px, navigasi aktif memakai blue tint, field memiliki border abu-abu dan keyboard focus ring biru, serta primary action menggunakan fill hitam. Preview dokumen dan warna watermark mempertahankan rendering sesuai konten.

Arah visual terinspirasi Dub: canvas terang, typography compact, border tipis, dan aksen biru. Nilai implementasi berikut dicocokkan dengan stylesheet aktif; perubahan visual dimulai dari pedoman ini sebelum mengubah kode.

### Pemetaan implementasi aktif

| Area | Source dan perilaku |
| --- | --- |
| Tokens | `app/tokens.css`: warna, typography, spacing, radius, sidebar 240px, mobile header 56px, transition 0,15/0,2 detik |
| Typography | Inter dimuat melalui Google Fonts pada `app/layout.tsx`; Satoshi/Geist Mono dideklarasikan sebagai font stacks, tanpa font loader tersendiri |
| Elevation | Runtime `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`, dan drawer bernilai `none`; primary button memakai shadow subtle |
| Page shell | `globals.css` untuk shell/private tools; `workspace.css` untuk public/auth/workspace; `page-layouts.css` untuk hierarchy dan layout per resource |
| Fields | `fields.css`, `TextField`, dan `FilePicker`; hover/focus/disabled/error, password visibility, native file input yang dapat difokuskan |
| Halaman publik | `PublicShell`, katalog `GuestTools`, dan tujuh `GuestToolPage` dengan form umum/PDF dan hasil bersama |
| Area akun | Dashboard di `components/workspace`; Riwayat Dokumen dan tools privat |
| Administrasi | Komponen `components/admin` dan AdminNavigation; monitoring berada di `/administration/processes` |
| Preview | StoredDocumentPreview meminta satu halaman per request; fullscreen menggunakan native dialog. Rendering Office dapat gagal dan harus menampilkan error/retry |

CSS menggunakan breakpoints sesuai layout: 1.100px untuk beberapa grid, 900px untuk katalog, 768/1.024px untuk shell lama, dan 640px untuk form/mobile. `page-layouts.css` memberi heading 24px pada mobile, menimpa ukuran 28px dari `workspace.css`; urutan import stylesheet penting. Target 44px diterapkan pada kontrol mobile terkait, bukan klaim seluruh elemen aplikasi sudah memenuhi accessibility.

### States dan interaksi yang harus dipertahankan

Konflik penyimpanan akun Admin menampilkan pesan bahwa data telah berubah dan action `Muat ulang data akun`. Status yang belum diedit mengikuti data terbaru sesudah reload. Simpan diblokir sampai reload sukses, kemudian Admin meninjau status sebelum menyimpan ulang. Error/read retry tidak menampilkan sukses palsu. Konfirmasi diperlukan saat status aktif sengaja diubah.

Pada komponen hasil converter dan merger urutan, toolbar, heading/badge serta baris berkas harus dapat membungkus pada viewport 320px. Nama berkas boleh memakai ellipsis, sedangkan tombol tetap terlihat dan tidak mendorong lebar halaman melewati viewport. Ukuran target interaksi mengikuti token yang tersedia.

- Refactor komponen tools mempertahankan label, layout, keyboard, modal/focus return, format hasil dan semua state tahap 2. Splitter/merger memakai thumbnail/metadata dari satu pembacaan info; retry preview tetap eksplisit dan kegagalan tidak menghilangkan input. Pembagian berkas kode tidak menjadi perubahan desain visual.

- Tahap 2: gangguan polling menampilkan bahwa status belum dapat dipastikan, bukan menyatakan konversi gagal. Action `Periksa status lagi` melanjutkan pembacaan job yang sama; `Tutup` melepaskan loading dan tidak mengklaim pembatalan. Job gagal yang telah dikonfirmasi menawarkan `Proses ulang` sebagai tindakan baru. Respons submit yang tidak pasti menawarkan riwayat, tanpa tombol retry yang langsung membuat job. Form mempertahankan input; status pending, processing, done, failed, dan gangguan pembacaan tetap berbeda.
- Guest tidak diarahkan ke riwayat akun: hasil request yang tidak pasti menampilkan penjelasan inline, melepas spinner, dan menonaktifkan submit ulang sampai pengguna mengosongkan form secara eksplisit. Error input 4xx tetap mempertahankan form yang dapat diperbaiki.

- Tampilkan loading, empty, error, retry, dan hasil sesuai data aktual. Perubahan input/opsi membatalkan hasil lama pada form Guest.
- Form kompresi PPTX User mendukung 100 MB dan melewati preview PDF; Guest dibatasi 25 MB. Tool lain mengikuti batasnya sendiri, dengan batas Guest lebih kecil sesuai [FR-12](PRD.md#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp). Uploader, pesan validasi dan Panduan & Batasan menampilkan batas sesuai jalur (Guest atau User).
- Riwayat Dokumen menampilkan ringkas pemakaian kuota `terpakai / 250 MB` dari API di atas daftar, memakai tokens/teks sekunder yang ada; saat penuh tampilkan penjelasan untuk menghapus riwayat lama atau menunggu masa berlaku berakhir, tanpa progress bar persentase buatan. Tampilkan ukuran hasil aktual, tanpa persentase kompresi buatan.
- Form kompresi tidak menambahkan paragraf penjelasan batas PPTX/dokumen/gambar maupun uraian mode Seimbang di bawah uploader. Batas pada uploader, validasi, dan Panduan & Batasan tetap tersedia; keterangan bahwa dokumen sumber tersimpan tetap dapat ditampilkan pada tools dokumen tersimpan.
- Pada tools publik dengan satu input, nama/ukuran berkas cukup tampil pada kartu uploader beserta preview; jangan mengulangnya dalam daftar di bawah. Antrean converter/merger yang menerima banyak berkas tetap menyediakan urutan dan hapus item. Penggantian input tunggal memakai kontrol kartu uploader; reset semua tetap tersedia untuk kumpulan berkas atau penyisipan dua dokumen.
- Antrean multi-berkas publik memakai pegangan drag dengan nomor posisi, nama, ukuran dan hapus. Hilangkan tombol Awal/naik/turun/Akhir. Drag memakai pointer mouse/touch; highlight menunjukkan item yang dipindahkan. Urutan baru diterapkan saat dilepas, Escape/pointer cancellation mengembalikan urutan awal. Keyboard pada pegangan: Space/Enter untuk mulai/simpan, panah/Home/End untuk posisi, Escape untuk batal; status posisi diumumkan. Area selain pegangan tetap dapat dipakai scroll pada mobile. Semua interaksi pengurutan/hapus dikunci saat validasi atau pemrosesan.
- Bedakan saved file, temporary result, expired/removed file, dan history. Tindakan download/preview mengikuti availability API.
- Modal dan drawer mengikuti kontrak keyboard/fokus pada bagian aksesibilitas P1; native dialog pada preview tetap diverifikasi bersama alur lainnya.

## Design tokens aktif

Source acuan nilai adalah `app/tokens.css`. Hindari menduplikasi seluruh deklarasi CSS dalam dokumentasi; gunakan token yang sudah tersedia pada implementasi.

### Warna

| Token | Nilai source |
| --- | --- |
| `--color-canvas-white` | `#ffffff` |
| `--color-paper-mist` | `#f5f5f5` |
| `--color-ash` | `#e5e5e5` |
| `--color-smoke` | `#d4d4d4` |
| `--color-pebble` | `#c8c8c8` |
| `--color-midnight-ink` | `#0a0a0a` |
| `--color-charcoal` | `#171717` |
| `--color-graphite` | `#262626` |
| `--color-slate` | `#404040` |
| `--color-steel` | `#525252` |
| `--color-fog` | `#737373` |
| `--color-silver` | `#a3a3a3` |
| `--color-electric-blue` | `#2563eb` |
| `--color-deep-sapphire` | `#1e40af` |
| `--color-primary-action-fill` | `#000000` |
| `--color-soft-mint` | `#dcfce7` |
| `--color-vivid-green` | `#16a34a` |
| `--color-tangerine` | `#ea580c` |
| `--color-lavender` | `#7c3aed` |
| `--color-active-blue` | `#dbeaff` |
| `--color-violet-tint` | `#f5f3ff` |
| `--color-yellow-tint` | `#fef9c3` |
| `--color-amber-tint` | `#fff7ed` |
| `--color-backdrop` | `rgb(10 10 10 / 35%)` |
| `--color-backdrop-strong` | `rgb(10 10 10 / 80%)` — pratinjau dokumen/fullscreen |
| `--clr-success` | `#166534` |
| `--clr-success-bg` | `#f0fdf4` |
| `--clr-success-border` | `#bbf7d0` |
| `--clr-error` | `#b91c1c` |
| `--clr-error-bg` | `#fef2f2` |
| `--clr-error-border` | `#fecaca` |
| `--clr-info` | `var(--color-deep-sapphire)` |
| `--clr-info-bg` | `#eff6ff` |
| `--clr-info-border` | `#bfdbfe` |
| `--clr-warning` | `#9a3412` |
| `--clr-warning-bg` | `var(--color-amber-tint)` |
| `--clr-bg` | `var(--color-canvas-white)` |
| `--clr-surface` | `var(--color-canvas-white)` |
| `--clr-border` | `var(--color-ash)` |
| `--clr-border-muted` | `var(--color-smoke)` |
| `--clr-text-primary` | `var(--color-charcoal)` |
| `--clr-text-muted` | `var(--color-steel)` |
| `--clr-text-subtle` | `var(--color-fog)` |
| `--clr-accent` | `var(--color-electric-blue)` |
| `--clr-accent-edge` | `var(--color-electric-blue)` |
| `--clr-wash` | `var(--color-active-blue)` |

### Typography dan ukuran

| Role/token | Nilai aktif |
| --- | --- |
| Font UI | Inter, lalu ui-sans-serif/system; weight 400/500/600 |
| Font display | Satoshi dengan fallback Inter/system; tidak ada Satoshi font loader tersendiri |
| Monospace | Geist Mono dengan fallback SFMono-Regular/Consolas; tidak ada loader tersendiri |
| Caption / body-sm / body | 11px / 13px / 14px |
| Body-lg / body-xl / subheading | 16px / 18px / 20px |
| Heading-sm / heading / heading-lg / display tokens | 24px / 30px / 36px / 48px |
| Page heading pada komponen | 28px desktop dan 24px mobile; ukuran token heading tidak otomatis sama dengan ukuran komponen |
| Form mobile | 16px dan tinggi minimum 44px pada kontrol terkait |

### Spacing, radius, dan elevation

Base spacing 4px; skala aktif: 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96, 112px. Radius input 6px, button/image/small card 8px, card 12px, large card 16px, pill 9999px. Gunakan nama token yang ada di source; contoh `--radius-large-cards`, bukan nama alias dari referensi lama.

Shadow aktif `--shadow-subtle: 0 1px 2px rgb(0 0 0 / 5%)`; button memakai token tersebut. Shadow sm/md/lg/xl/drawer bernilai none. Jangan memakai contoh shadow elevated dari referensi lama sebagai nilai runtime.

### Layout

| Bagian | Pedoman aktif |
| --- | --- |
| Page max-width token | 1200px; `.workspace-page` membatasi area utamanya ke 1120px |
| Sidebar / mobile header | 240px / 56px |
| Gap halaman workspace | 24px |
| Section/card/element tokens | 64px / 16px / 8px |
| Responsive | Grid memiliki breakpoint 1100/900px, shell 1024/768px, kontrol mobile 640px, katalog sangat kecil 359px |
| Motion | Transition 0,15 dan 0,2 detik; stylesheet menyediakan reduced-motion rule |

## Komponen dan interaction states

Primary action memakai fill hitam dan teks putih; secondary action memakai surface putih/transparan dengan border Ash. Button standar pada shared workspace mempunyai tinggi minimum 40px; mobile terkait 44px. Fokus shared controls memakai outline biru 3px dengan offset 4px. Disabled memakai opacity dan cursor yang sesuai, bukan label sukses palsu.

Gunakan PageHeading untuk judul; TextField untuk input berikon/password toggle; FilePicker untuk native upload. PublicShell menangani navigasi publik dan Sidebar/AdminNavigation menangani area login sesuai role. Komponen lama private tools masih memiliki inline styles; kepatuhan seluruh layar harus diuji secara visual, bukan disimpulkan dari tokens saja.

| Keadaan | Perilaku yang diharapkan |
| --- | --- |
| Loading | Status proses terlihat; hindari submit berulang |
| Empty | Jelaskan data belum tersedia dengan action yang relevan |
| Error | Pesan jelas dan retry jika operasinya dapat dicoba ulang |
| Success | Hasil berdasarkan API/berkas aktual; ukuran dan status tidak direkayasa |
| Temporary / expired / removed | Jelaskan availability dan batas penyimpanan; history tetap dapat ada |
| Modal/preview | Label yang jelas, kontrol tutup, keyboard/focus yang dapat dioperasikan; native dialog dipakai pada stored preview |

Kompresi PPTX tidak menjalankan preview PDF sebelum proses; preview manual pada detail dokumen tetap merupakan fitur terpisah dan dapat terkena batas file/halaman. ZIP hasil dapat diunduh, tetapi tidak ditampilkan sebagai format sumber yang didukung stored tools.

### Aksesibilitas P1: modal, drawer, dan nama kontrol

- Panduan fitur, processing, upload preview, dan fullscreen converter/splitter menggunakan shared native modal dialog dengan nama/deskripsi yang dapat dibaca assistive technology. Fokus masuk ke dialog saat dibuka, Tab/Shift+Tab tetap di dalamnya, dan konten di belakang tidak interaktif. Saat ditutup, fokus kembali ke pemicu yang masih tersedia; bila pemicu hilang/disabled, gunakan heading halaman sebagai fallback.
- Escape, tombol tutup, dan klik backdrop menutup panduan/preview. Processing yang masih berjalan tidak dapat ditutup melalui Escape/backdrop karena UI belum menyediakan cancellation; status berjalan menjelaskan hal ini. Pada kegagalan, action tutup/retry tetap dapat digunakan dengan keyboard. Status proses diumumkan tanpa membaca ulang timer setiap detik.
- Sidebar desktop tetap navigasi biasa. Pada lebar maksimum 768px, drawer tertutup tidak masuk urutan Tab atau accessibility tree. Drawer terbuka memiliki dialog semantics, fokus awal pada tombol tutup, focus trap, background inert, Escape/backdrop untuk tutup, dan focus return ke tombol menu. Perubahan breakpoint kembali ke desktop melepas seluruh pembatasan modal. Tombol menu memiliki `aria-expanded` dan `aria-controls`.
- Setiap input/select/textarea tools dan riwayat memiliki accessible name melalui native label, `aria-labelledby`, atau `aria-label`. Label yang terlihat harus terhubung ke kontrol; placeholder tidak menggantikan label. Tombol ikon memiliki nama tindakan; pilihan warna/rotasi dan password visibility mengekspos selected/pressed state. Identitas kontrol berulang mengikuti dokumen/opsi yang terkait.
- Verifikasi memakai keyboard nyata di browser desktop/mobile, pembacaan accessibility tree/nama kontrol, serta regression tests yang relevan. Ini bukan klaim audit screen reader penuh. Perapian font mobile, grid responsive, loading/error, dan perhitungan progress termasuk P2 dan tidak diubah oleh P1.

### Feedback sukses

Toast/notice memakai tokens warna yang tersedia, gap 8px, padding toast 12px (kanan 8px), radius card 12px dan small card 8px; shadow toast mengikuti shadow-sm (none). Teks memakai body-sm/leading-body-sm dan warna Charcoal/Graphite; hover tombol tutup memakai Paper Mist. Indikator error converter dan warning panduan memakai clr-error/clr-warning; teks ukuran berkas memakai caption 11px. Nilai spacing, radius dan typography yang sesuai skala pada modul support/error dihubungkan ke token bersama. Warna kategori/watermark pengguna dan branding Google tetap mengikuti kontraknya masing-masing.

Toast dipakai untuk mutation singkat seperti rename dan delete riwayat. Posisi kanan bawah desktop dan mengikuti lebar viewport mobile dengan margin 16px; maksimum tiga pesan terlihat. Toast tidak memakai backdrop/modal atau memindahkan fokus. Teks menjelaskan aksi yang selesai, ikon disertai teks, close button minimum 44px. Success/info memakai live status polite; error memakai alert. Auto-dismiss berhenti saat pointer/fokus berada di toast; durasi nol bertahan sampai ditutup.

Konfirmasi reset password tetap di halaman dengan action login. Registrasi/check-email dan forgot/resend menggunakan kalimat bersyarat yang sama tanpa menyatakan akun pasti ada atau email pasti terkirim. Login cukup redirect. Form sukses memakai status yang dapat dibaca screen reader; error baru menghapus konfirmasi lama.

Panel hasil tetap menjadi feedback utama processing: ukuran aktual, download, serta masa berlaku hasil sementara. `202`/pending/processing memakai status berjalan. `done` tanpa output tersedia tidak mendapat indikator sukses atau action download. Pesan download berbunyi “Unduhan dimulai”, karena browser tidak mengonfirmasi penyimpanan di perangkat.

### Perbaikan P2: loading, responsive, dan progress

- Pemilihan satu dokumen pada converter mempertahankan instance uploader sepanjang validasi/preview. Preview berhasil maupun gagal melepas loading; berkas tetap dapat diproses ketika preview gagal. Pergantian berkas, gambar/batch, clear, dan unmount tidak boleh meninggalkan form terkunci atau menerima hasil preview dari pilihan lama.
- Pada lebar maksimum 640px, field text/password/number/search, select, dan textarea memakai font 16px serta tinggi minimum 44px. Inline style tidak boleh mengalahkan ukuran mobile ini. Kontrol navigasi mobile, pagination riwayat, dan tombol password terkait memiliki target minimum 44px. Tabel lebar tetap digeser di dalam wrapper; konten halaman dan modal tidak terpotong pada 320px.
- Grid hasil converter dan batas fitur pada panduan mengecil mengikuti container. Header panduan dapat membungkus judul/badge, tombol tutup tidak menyusut, dan body modal dapat digulir. Group rotasi/warna watermark menumpuk atau membungkus pada layar kecil. Font/spacing lain tetap mengikuti token yang ada.
- Daftar dokumen membedakan fetch awal/perubahan filter, kegagalan fetch dengan retry, hasil kosong yang terkonfirmasi, dan hasil berisi data. Respons query lama tidak mengganti query terbaru; loading/error tidak menampilkan empty state palsu. Mutation error tetap terpisah dari error pembacaan.
- Pesan error pada workspace/Admin mempertahankan warna `--clr-error` beserta alert semantics meskipun berada di dalam paragraph biasa. Status/error harus berdasarkan hasil operasi yang sebenarnya.
- ProcessingModal tidak menaikkan progress berdasarkan timer dan tidak menebak tahap engine dari rentang persentase. Pending/Guest/request awal atau progress API yang tidak valid memakai indikator indeterminate tanpa angka. Status processing dengan progress API finite pada rentang 0–100 menampilkan angka API persis; timer hanya menunjukkan durasi. `done` baru mendapat konfirmasi selesai/100% bila output siap diunduh; status tidak valid atau hasil tidak tersedia memberi penjelasan aman. Progressbar memiliki accessible name dan `aria-valuenow` hanya saat determinate; reduced motion tetap dihormati.
- Verifikasi P2 memakai respons sintetis lambat/gagal/kosong/berisi, race query, pemilihan file tunggal/batch, dan browser 320/390px serta desktop. Batas akses/resource dan mekanisme modal P1 tetap dipertahankan. Konsolidasi seluruh styling termasuk P3.

### Tampilan ringkas HP (T-193)

Berlaku pada lebar maksimum 640px; desktop dan tablet tidak berubah. Aturan dipusatkan di `app/mobile.css` (diimpor terakhir), kecuali yang memang milik CSS Module. Field 16px, target sentuh 44px dan larangan page overflow pada 320px tetap berlaku.

- **Publik.** Header setinggi sekitar 60px dan footer satu baris. Katalog menjadi daftar satu kolom: ikon, nama, deskripsi dan panah. Badge kemampuan tidak diulang pada kartu katalog di HP; badge tetap tampil di bawah judul halaman tool.
- **Halaman tool.** Judul/deskripsi dan tombol panduan berada sejajar; label visual tombol dipendekkan menjadi "Panduan" dengan accessible name lengkap. Dropzone lebih pendek dan teks bawaannya menjadi "Ketuk untuk memilih berkas". Panel pratinjau Pisah halaman yang masih kosong disembunyikan sampai berkas dipilih. Teks bantuan tidak menyebut posisi "kiri/kanan" karena panel menumpuk di HP.
- **Riwayat dokumen.** Tabel menjadi daftar kartu tanpa geser horizontal: pilihan, nama (dibungkus penuh, tidak dipotong), status, fitur, ukuran, waktu dan seluruh aksi terlihat. Filter fitur menjadi satu baris yang dapat digeser; kartu ringkasan jumlah disembunyikan karena angka yang sama ada pada filter. Toolbar batch menempel di bawah header mobile, tidak tertutup olehnya. Semantics tabel dipertahankan dengan role eksplisit.
- **Admin dan bantuan.** Metrik dua kolom, filter dua kolom (tanggal dan pencarian satu baris penuh), pager satu baris, daftar pengguna berupa kartu dengan aksi yang terlihat, dan detail audit sejajar label/nilai. Tabel pemantauan proses yang berkolom banyak tetap digeser di dalam wrapper.
- **Autentikasi.** Jarak card dirapatkan; Ingat saya dan Lupa password sejajar bila lebarnya cukup.

### Konsolidasi P3: tools privat dan riwayat

- Lima tools privat dan riwayat memakai shared ToolPage/ToolHeader dengan page gap 24px, heading PageHeading, serta action di header yang membungkus pada mobile. Margin header tambahan tidak menggandakan jarak antar-section. ToolStack memusatkan susunan section vertikal dengan gap token yang dipilih per konteks.
- Style statis identik yang berulang pada enam halaman didefinisikan sekali di CSS Module tools bersama: row/stack, label/heading, warna semantic, field hints, icon, pilihan mode, dan panel ringkasan/hasil. Style khusus satu preview/simulasi dan nilai runtime seperti opacity, warna watermark, persentase, atau posisi tetap boleh lokal. Tidak membuat salinan token atau style object per halaman untuk aturan bersama.
- ToolResultHeader memusatkan icon, heading, dan deskripsi selesai. Download hasil memakai anchor DownloadLink yang distyle sebagai tombol; tidak ada button interaktif di dalam anchor. Action batch primary mengikuti fill hitam; danger dan inverse toolbar memiliki variant eksplisit yang memakai token bersama.
- Pagination riwayat memakai komponen UI bersama dengan label Indonesia, nomor halaman/ellipsis, pilihan 10/20/50/100, disabled state, keyboard focus, dan target mobile yang sama. Filter, page reset, pemilihan berkas, API, nama/ukuran hasil, serta callback pemrosesan/rename/download/delete tetap mengikuti perilaku yang sudah ada.
- P1/P2 tetap acuan untuk modal/fokus, field 16px dan target 44px pada mobile, grid tanpa page overflow 320px, loading/error/empty/retry, serta progress API/indeterminate. Periksa browser desktop/mobile pada enam halaman beserta state pilihan, hasil, dan riwayat; catat pengecualian verifikasi tanpa mengklaim audit rilis lengkap.
- Pilihan mode merger dan kontrol pagination membungkus pada mobile sehingga label/tombol tetap berada di dalam container; scroll horizontal tabel tidak boleh memotong navigasi halaman.

### Kepatuhan kontrol dan state (T-178/T-179)

- Tab filter Riwayat memakai class bersama (border Ash, fill hitam saat aktif) dan mengekspos `aria-pressed`; hitungan per fitur berasal dari `feature_counts` API untuk semua tab, termasuk Atur halaman PDF dan Nomor halaman. Sebelum hitungan berhasil dimuat, badge angka tidak ditampilkan agar tidak muncul nol palsu.
- Pada lebar maksimum 640px, kontrol kecil tools privat — preset teks watermark, zoom/reset/tutup pratinjau upload, tautan pratinjau dan tombol ganti berkas pada uploader, aksi ikon tabel riwayat serta tombol naik/turun batch gambar — memiliki target minimum 44×44px. Desktop mempertahankan ukuran compact. Tombol ikon selalu memiliki `aria-label`, bukan hanya `title`. Pada baris batch gambar, aksi pindah ke baris sendiri di mobile agar nama berkas tetap terlihat; item grid tools memakai `min-width: 0` sehingga nama berkas panjang terpotong ellipsis tanpa melebarkan halaman.
- Baris riwayat terpilih memakai `--clr-info-bg`. Indikator loading memakai ikon `Loader2` beranimasi disertai teks, bukan karakter atau emoji; ikon informasi dan dokumen memakai set ikon lucide.
- Ukuran teks tools privat mengikuti token: caption 11px, body-sm 13px, body 14px dan body-lg 16px. Nilai pecahan atau 15/17px dipetakan ke token terdekat.

### Tokenisasi menyeluruh (T-180)

- Seluruh stylesheet dan inline style memakai skala typography yang ada; tidak ada token 12px. Teks 9–11,5px memakai caption, 12–13,5px memakai body-sm, kecuali badge status/tag yang memakai caption seperti badge compact. 14px body, 15–17px body-lg, 18px body-xl, 20px subheading, 24px heading-sm. Page heading komponen tetap 28px desktop/24px mobile.
- Spacing gap/padding/margin mengikuti kelipatan 4px dengan pembulatan ke nilai terdekat; 1–3px hanya untuk penyesuaian hairline (border offset, badge compact). Radius memakai nama token; lingkaran memakai 50%.
- Overlay/transparansi diturunkan dari warna palet melalui `color-mix`, bukan rgba bebas. Dialog biasa (panduan, support, drawer) memakai `--color-backdrop`; pratinjau dokumen dan fullscreen gambar memakai `--color-backdrop-strong` agar konten tetap kontras.
- Button `.btn` secondary, pagination dan baris tabel global memakai hover Paper Mist yang sama dengan button/tabel workspace. Warna ikon katalog Guest terikat pada tool (Konversi tangerine, Kompresi hijau, Pisah halaman lavender, lainnya biru), bukan urutan kartu.
- Pengecualian yang tetap literal: warna konten pengguna (watermark), branding tombol Google, dan fallback warna pada halaman error yang harus berfungsi tanpa layout utama.

### Nilai akun MVP (FR-11)

- **Ajakan Guest.** Di bawah action hasil Guest, kartu `workspace-card` ringkas dengan judul "Simpan waktu dengan akun SmartDoc", daftar manfaat berikon (riwayat unduh ulang, lanjutkan ke tool lain, kompres banyak berkas, preset watermark, proses latar belakang) dan action Daftar (primary) serta Masuk (secondary). Tidak tampil untuk user login; membungkus pada 320px; target 44px mobile.
- **Lanjutkan ke tool lain.** Panel ketersediaan hasil (`ToolResultAvailability`) menambah baris "Lanjutkan dengan" berisi tautan `ui-button` ke tool yang cocok dengan format hasil. Halaman tujuan menampilkan kartu sumber (nama hasil dan keterangan "dari riwayat, berlaku sampai …") menggantikan uploader, dengan action "Gunakan berkas lain" yang kembali ke upload biasa. Error sumber (kedaluwarsa/tidak ditemukan) tampil sebagai alert dengan action yang sama. Pratinjau sumber PDF dicoba ulang sekali otomatis bila slot pratinjau sedang sibuk (429) sebelum menampilkan error dan tombol coba ulang. Tombol `.ui-button--primary` berwarna hitam di semua konteks, termasuk kartu ajakan Guest.
- **Kompres banyak berkas.** Kompresi memiliki pilihan mode "Satu berkas" / "Banyak berkas" memakai tombol mode tools bersama (`aria-pressed`). Mode banyak memakai `FilePicker` multiple, daftar berkas dengan status (Menunggu/Memproses/Selesai/Gagal) berbentuk teks + ikon, tombol Mulai kompres dan Unduh semua (ZIP) setelah minimal satu berhasil. Daftar membungkus di 320px.
- **Preset watermark.** Di atas pengaturan watermark: select berlabel "Preset" (opsi kosong = pengaturan manual), tombol Terapkan dan Hapus, serta form ringkas "Simpan sebagai preset" (input nama + tombol). Status sukses/error memakai live region; field mengikuti fields.css dan target 44px mobile.

### Email autentikasi (T-192)

Email verifikasi dan reset password dikirim sebagai `multipart/alternative`: bagian teks polos berisi isi yang sama dan HTML bermerek. HTML memakai layout tabel lebar maksimum 560px dengan CSS inline, latar `#f5f5f5`, kartu putih berborder `#e5e5e5` dan radius 12px, teks `#0a0a0a`/`#404040`, teks sekunder `#737373`, font Inter dengan fallback sistem, serta tombol utama hitam `#000000` berteks putih (tinggi sentuh minimal 44px). Tanpa gambar eksternal, pelacak, atau JavaScript; nama "SmartDoc" tampil sebagai teks.

| Bagian | Verifikasi email | Reset password |
| --- | --- | --- |
| Subjek | Verifikasi email akun SmartDoc Anda | Atur ulang password SmartDoc |
| Judul | Verifikasi alamat email Anda | Permintaan atur ulang password |
| Isi | Terima kasih telah mendaftar; tombol mengaktifkan akun | Ada permintaan atur ulang password untuk akun yang memakai alamat ini |
| Tombol | Verifikasi email | Atur ulang password |
| Keamanan | Bila tidak merasa mendaftar, abaikan; akun tidak aktif tanpa verifikasi | Bila tidak meminta, abaikan; password tidak berubah |

Semua email menyebut masa berlaku tautan 30 menit dan sekali pakai, menampilkan URL lengkap sebagai cadangan bila tombol tidak berfungsi, dan footer "Email ini dikirim otomatis oleh SmartDoc. Mohon tidak membalas email ini." dengan tautan situs dari `FRONTEND_URL`. URL dan alamat di-escape pada HTML; isi tidak memuat token selain di dalam tautan.

### Registrasi tanpa password (T-194)

Form Daftar berisi email dan persetujuan. Halaman tautan verifikasi berisi Password, Konfirmasi password dan tombol "Simpan password dan masuk", memakai field, state error dan target sentuh yang sama dengan reset password. Teks halaman dan email menjelaskan bahwa password dibuat setelah tautan dibuka.

## Batas dan verifikasi desain

### Navigasi halaman autentikasi

Halaman autentikasi publik memakai breadcrumb `Beranda / nama halaman` di atas card, dengan Beranda menuju `/`, separator dekoratif dan halaman aktif `aria-current=page`. Tidak ada tautan berlabel Login user atau deretan navigasi generik di footer. Pada login User, Lupa password berada sejajar opsi Ingat saya, membungkus dengan rapi pada 320px; CTA `Belum punya akun? Daftar` berada di bawah pilihan login. Registrasi menampilkan `Sudah punya akun? Masuk`; pemulihan/verifikasi menyediakan tautan kembali ke halaman masuk. Login Admin tidak menampilkan pendaftaran User. Profil tetap mempunyai tautan kembali ke dashboard tanpa breadcrumb publik atau CTA daftar. Navigasi memakai native links, focus-visible, target 44px, dan tidak mengubah payload, role atau lifecycle auth.

### Google login lokal

Tools User Atur Halaman PDF dan Nomor Halaman memakai ToolPage/ToolHeader, cards, fields, buttons dan state pemrosesan bersama. Sidebar dan shortcut dashboard memuat kedua tools. Pengaturan halaman memakai thumbnail/sortable list dengan alternatif keyboard serta putar per halaman/semua dan reset; Nomor Halaman menampilkan enam posisi dan nomor awal beserta rentang hasil. Hasil menampilkan unduhan dan proses baru; status tidak pasti menyediakan pemulihan/riwayat tanpa submit ulang. Layout mendukung 320px. Badge kemampuan ringkas memakai komponen badge tools yang sudah ada.

Profil dan onboarding menampilkan zona waktu tetap `(UTC+07:00) Bangkok, Hanoi, Jakarta` sebagai informasi berlabel, bukan dropdown. Nilai internal Asia/Jakarta; teks dapat membungkus di layar 320px. Nama tampilan tetap dapat diedit dan password onboarding mengikuti aturan yang ada.

Jika callback gagal saat sesi User masih aktif, feedback diarahkan ke profil agar auto-redirect login tidak menghilangkan pesannya. Kode error tetap memakai allowlist; pengguna tanpa sesi membaca feedback pada login.

Login/registrasi User menampilkan pilihan Google terpisah dari form password bila capability backend aktif; Admin tidak menampilkannya. Tombol putih berborder dengan logo Google resmi dan teks gelap mengikuti branding Google, target minimal 44px. Bagian Google hanya berisi tombol login tanpa checkbox persetujuan/Remember me tambahan. Tombol disabled selama request/pindah ke Google, error tetap terlihat dan input tidak hilang. Kembali lewat Back dari Google melepas busy state, termasuk halaman yang dipulihkan dari browser cache. Tidak memindahkan checkbox Google ke onboarding; form email/password tetap memakai ketentuannya sendiri. Profil User menyediakan tombol Hubungkan Google atau status Google terhubung; linking tidak mengganti identitas akun maupun formulir profil. Callback batal/expired/conflict/provider gagal menampilkan pesan Indonesia yang aman pada login/profil; tidak menampilkan code/token/error mentah. Khusus User, onboarding akun Google yang belum punya password menampilkan nama, informasi zona waktu tetap, Buat password SmartDoc dan Konfirmasi password; nama dan kedua field password wajib. Penjelasan menyebut password dipakai untuk login email SmartDoc. Profil akun yang sudah mempunyai password tidak menampilkan field pembuatan ini; error mempertahankan input dan tidak memberi sukses palsu. Verifikasi pada 320px dan desktop, keyboard, callback sukses/gagal, serta password login regression.

### Halaman error

404/403/500/503 menggunakan shared full-page surface: brand SmartDoc, indikator kode, satu heading dan deskripsi pendek, primary action hitam serta secondary action dengan border Ash. Canvas putih, aksen biru terbatas, typography Inter/system, responsive tanpa horizontal overflow pada 320px. Navigasi tetap dapat digunakan ketika AuthProvider atau layout utama gagal.

404 menawarkan beranda dan kembali dengan fallback aman; 403 menawarkan halaman sesuai role atau beranda; 500 menawarkan retry boundary dan beranda; 503 menawarkan retry pemeriksaan layanan dan beranda. Judul dan kode tidak hanya dibedakan melalui warna. Halaman menyediakan main landmark, heading, focus-visible, action target minimum 44px, dan status retry yang dapat dibaca screen reader. Raw error, token, path, dan detail backend tidak menjadi konten halaman.

Inter dimuat dari Google Fonts; hasil dapat menggunakan fallback bila jaringan/font tidak tersedia. Dokumen ini tidak mengasumsikan semua font display telah dimuat. Verifikasi modal, drawer, dan nama kontrol P1 mengikuti T-080–T-083. Kesetaraan keyboard, touch, kontras, screen reader, dan layout seluruh ukuran tetap mengikuti T-052/T-053.

Referensi Dub dipakai sebagai arah visual; angka frekuensi komponen, hero mockup, logo customer, contoh CSS/Tailwind, dan palet alternatif dari sumber referensi bukan spesifikasi aktif SmartDoc. Saat mengubah UI, perbarui pedoman relevan di sini dan task sebelum mengubah stylesheet/komponen.


### Hard delete pada riwayat

Konfirmasi Hapus riwayat menyebut berkas dan record terkait dihapus permanen/tidak dapat dibatalkan, baik single maupun batch. Tombol aktif dikunci saat operasi berjalan. Sukses memperbarui tabel/count/pagination agar record tidak kembali; error/unknown tidak dianggap berhasil dan pengguna dapat memeriksa ulang melalui refresh.


### Dashboard analitik Admin

Dashboard memisahkan kartu kondisi saat ini (akun, proses aktif) dari penggunaan historis periode terpilih. Filter 7/30/90 hari serta channel semua/workspace/Guest memakai field standar. Grafik aktivitas harian SVG dengan legenda teks dan tabel angka dalam disclosure; grafik memakai wrapper horizontal-scroll berlabel/fokus keyboard dan lebar minimum 720px agar label tetap terbaca di mobile; tabel per-tool total/berhasil/gagal, kartu registrasi/tiket dan status bantuan terkini. Primary/warna tokens, card border Ash, gap 24px, keyboard/table wrapper mobile 320px; periode UTC dan batas cakupan Guest/backfill diberi keterangan. Tidak menampilkan data dummy atau isi dokumen/pengguna.
