# SmartDoc — Product Requirements Document

Diperbarui: 2 Desember 2026. Status: development dan validasi lokal. Dokumen ini mendefinisikan kebutuhan produk; rencana pekerjaan tersedia di [task.md](task.md), keputusan teknis di [ARCHITECTURE.md](ARCHITECTURE.md), dan referensi visual di [DESIGN.md](DESIGN.md).

Baseline kebutuhan diselaraskan melalui inspeksi working tree dan pemeriksaan terarah pada tanggal tersebut. Dokumen ini memuat perilaku produk yang dituju; status implementasi, hasil tests, dan gap berada di task. Kelulusan pemeriksaan terarah tidak berarti seluruh acceptance criteria sudah terverifikasi.

## 1. Problem Statement

Pengguna perlu mengolah dokumen dalam berbagai format, mengecilkan ukuran berkas, mengatur halaman, serta menambahkan watermark atau password. Pekerjaan ini sering membutuhkan beberapa aplikasi berbeda dengan hasil dan batas yang tidak jelas.

SmartDoc berfokus pada document tools: publik untuk kebutuhan sekali pakai, dan versi akun dengan proses di latar belakang serta riwayat hasil sementara. Penyimpanan dokumen permanen, folder, dan kalender/tugas dihapus pada 2 Desember 2026 ([FR-04](#fr-04--penyimpanan-dokumen-dihapus), [FR-05](#fr-05--tugas-event-kalender-dan-pengingat-dihapus)). Masalah yang harus ditangani adalah ketidakjelasan hasil pemrosesan, risiko perubahan atau kehilangan isi dokumen, dan akses lintas akun yang tidak sah.

Pernyataan masalah ini menjadi dasar kebutuhan produk. Dokumen ini belum memuat hasil user research, ukuran pasar, atau metrik penggunaan produksi.

## 2. Goals

- Memungkinkan Guest menggunakan tujuh document tools dan mengunduh hasil tanpa membuat akun.
- Menyediakan akun User dengan tools privat, proses di latar belakang, dan riwayat hasil sementara yang dapat diunduh ulang selama masa berlaku.
- Menjaga kepemilikan hasil pemrosesan pada setiap operasi, termasuk ketika pengakses memiliki role Admin.
- Memberikan hasil unduhan yang valid, status pemrosesan yang sesuai keadaan sebenarnya, dan pesan kegagalan yang dapat ditindaklanjuti.
- Mendukung kompresi PPTX hingga 100 MB dengan mode Seimbang, tanpa menghapus slide, teks, catatan, atau objek.
- Menyediakan administrasi akun dan pemantauan operasional tanpa membuka isi dokumen pengguna.

Keberhasilan dinilai dari terpenuhinya acceptance criteria, pengujian dengan data terisolasi, dan pemeriksaan hasil dokumen. Target adopsi, conversion rate, SLA produksi, dan target durasi untuk setiap jenis dokumen belum ditetapkan. Kelulusan automated tests tidak menjadi bukti production readiness.

## 3. Target Users

| Target user | Kebutuhan utama | Hak akses |
| --- | --- | --- |
| Guest | Mengolah dokumen sekali pakai dan langsung mengunduh hasil | Halaman document tools publik; tanpa penyimpanan permanen atau riwayat akun |
| User | Memproses dokumen di latar belakang dan mengunduh ulang hasil selama masa berlaku | Tools privat, riwayat hasil sementara, Pusat Bantuan, dan profil |
| Admin | Mengatur akses akun dan memantau kesehatan layanan | Console administrasi, status akun, pencabutan sesi, metadata proses, audit, konfigurasi read-only, dan profil sendiri |

Guest merupakan keadaan tanpa autentikasi, bukan role akun yang disimpan di database. Role akun adalah `user` dan `admin`. Registrasi publik selalu membuat User. Pembuatan Admin menggunakan seed CLI secara eksplisit. Admin tidak memperoleh akses ke dokumen atau hasil pemrosesan akun lain.

## 4. User Stories

| ID | User story | Acceptance criteria |
| --- | --- | --- |
| US-01 | Sebagai Guest, saya ingin mengolah dokumen tanpa registrasi agar dapat langsung memperoleh hasil. | Tujuh tools tersedia di URL publik; hasil dapat diunduh; tidak ada Document atau Job dalam riwayat akun. |
| US-02 | Sebagai pengguna, saya ingin mengompres PPTX besar agar lebih mudah dibagikan. | PPTX valid hingga 100 MB diterima selama memenuhi batas keamanan/resource; seluruh slide dan komponen tetap tersedia; hasil tidak lebih besar dari sumber. |
| US-03 | Sebagai pengguna, saya ingin mengetahui ukuran hasil yang sebenarnya agar dapat menilai penghematan. | Ukuran dan persentase pengurangan berasal dari berkas hasil, bukan angka estimasi. |
| US-04 | Sebagai User, saya ingin mendaftar dan memverifikasi email agar dapat menggunakan tools akun dan riwayat. | Konfirmasi password dan persetujuan terms diwajibkan; link verifikasi sekali pakai; verifikasi dilanjutkan ke onboarding. |
| US-05 | Dihapus 2 Desember 2026 (folder dokumen). | Lihat [FR-04](#fr-04--penyimpanan-dokumen-dihapus). |
| US-06 | Dihapus 2 Desember 2026 (pemrosesan dokumen tersimpan). | Lihat [FR-04](#fr-04--penyimpanan-dokumen-dihapus). |
| US-07 | Dihapus 2 Desember 2026 (tugas, event, dan kalender). | Lihat [FR-05](#fr-05--tugas-event-kalender-dan-pengingat-dihapus). |
| US-08 | Sebagai User, saya ingin aktivitas pemrosesan tercatat agar perubahan dapat ditelusuri. | Aktivitas hasil milik sendiri tersedia melalui API dengan pagination dan kode kegagalan yang aman. |
| US-09 | Sebagai User, saya ingin sesi akun terlindungi agar akses dapat dicabut saat logout atau reset password. | Logout dengan bukti refresh yang valid dan reset password mencabut seluruh sesi; logout tanpa bukti sesi hanya membersihkan browser dengan scope yang jujur. Token mentah tidak disimpan di localStorage atau tabel autentikasi. |
| US-10 | Sebagai Admin, saya ingin mengatur status dan sesi akun agar akses layanan dapat dikendalikan. | Tindakan memerlukan otorisasi Admin dan tercatat dalam audit; password dan session token tidak ditampilkan. |
| US-11 | Sebagai Admin, saya ingin memantau proses dan kesehatan layanan tanpa membaca dokumen pengguna. | Console hanya menampilkan metadata yang diizinkan; tidak ada preview atau download hasil pengguna lain. |
| US-12 | Sebagai pengguna, saya ingin kegagalan pemrosesan dijelaskan agar dapat mencoba kembali. | Output kosong atau parsial tidak dinyatakan berhasil; proses terputus saat restart ditandai gagal dan meminta unggah ulang. |

## 5. Functional Requirements

### FR-01 — Document tools publik

- Antrean multi-berkas converter dan merger publik diatur melalui drag and drop dengan mouse/touch. Tidak ada tombol Awal/naik/turun/Akhir; pegangan juga mendukung keyboard untuk memindahkan dan membatalkan perubahan. Urutan dikirim sesuai susunan terakhir tanpa mengubah isi atau menghilangkan berkas. Pengurutan dikunci selama validasi/pemrosesan.

- Landing page `/` menampilkan katalog tools. `/semua-alat` menampilkan katalog yang sama sebagai halaman tersendiri tanpa hero dan dapat dibuka tanpa akun. Setiap tool memiliki halaman publik: `/konversi`, `/kompresi`, `/pisah-halaman`, `/gabung-berkas`, `/watermark-sandi`, `/atur-halaman`, dan `/nomor-halaman`.
- Tamu dan akun memakai tampilan alat yang sama (T-198). Unggahan menampilkan persen dari byte yang terkirim dan dapat dibatalkan sebelum selesai. AC: pembatalan sebelum unggahan selesai tidak membuat job, tidak menampilkan status belum pasti, dan mempertahankan berkas serta pilihan; sesudah unggahan selesai tidak ada tombol batal; putus koneksi tanpa pembatalan tetap berstatus belum pasti.
- Pengguna memilih alat dulu, lalu berkas. Kartu alat menjelaskan kegunaannya; format dan batas ukuran tampil di area unggah serta panduan halaman alat (T-198, menggantikan badge kemampuan).
- Converter menyediakan Office atau gambar ke PDF, serta PDF ke DOCX/JPG/PNG. Pilihan output mengikuti format input yang didukung. Banyak input hanya digunakan untuk gambar menjadi PDF.
- Input Office yang didukung adalah DOCX/XLSX/PPTX, gambar JPG/JPEG/PNG. Splitter dan watermark menerima PDF/DOCX; merger dan compressor menerima format yang didukung sesuai tool. Atur halaman dan nomor halaman hanya menerima PDF. ZIP hasil bukan sumber yang dapat diproses ulang oleh tools.
- Konversi PDF ke gambar pada Guest menghasilkan ZIP; pada jalur privat satu halaman menghasilkan berkas gambar dan banyak halaman menghasilkan ZIP. UI harus menawarkan hasil sesuai berkas aktual.
- Splitter mendukung rentang halaman, fixed chunks, dan ZIP berisi halaman individual. Input rentang atau ukuran chunk ditampilkan sesuai mode yang dipilih.
- Merger mendukung penggabungan dan penyisipan dokumen di awal, akhir, atau sesudah halaman tertentu. Mode penyisipan menerima dua input.
- Watermark mendukung teks, opacity, rotasi, ukuran font, warna, dan proteksi password PDF.
- Atur halaman PDF menerima satu PDF dan menghasilkan PDF dengan seluruh halaman sumber tepat satu kali. Pengguna menyusun halaman lewat drag and drop mouse/touch atau keyboard, memutar halaman tertentu maupun semua halaman per 90°, dan mengembalikan susunan/rotasi awal. Server menolak urutan tidak lengkap, duplikat, nomor di luar dokumen, atau rotasi selain 0/90/180/270. Halaman, isi dan jumlah halaman tidak dihapus; preview yang gagal harus dapat dicoba ulang sebelum pengaturan dikirim.
- Nomor halaman menerima satu PDF dan menghasilkan PDF berisi nomor berurutan pada setiap halaman; nomor awal bilangan bulat 1–999999, posisi atas/bawah × kiri/tengah/kanan. Nomor mengikuti orientasi tampilan halaman, termasuk PDF campuran portrait/landscape, crop dan rotasi; jumlah serta konten halaman sumber dipertahankan. Nomor dapat menimpa isi yang berada pada posisi terpilih, sehingga hasil perlu ditinjau pengguna. Font/warna/format nomor khusus dan pemilihan sebagian halaman di luar scope.
- Kedua tool baru mengikuti batas file PDF, halaman, rate limit dan concurrency Guest yang tersedia. Tidak ada workspace/history atau endpoint penyimpanan. Info privasi tersedia di dekat uploader seluruh tools Guest dan pada hasil, dengan penjelasan bahwa salinan server dihapus setelah hasil dikirim dan hasil browser perlu diunduh sebelum meninggalkan halaman.
- Perubahan berkas atau opsi menghapus hasil unduhan sebelumnya agar hasil lama tidak disalahartikan sebagai hasil baru.
- Pada seluruh tools Guest, input, berkas antara, preview dan output hanya digunakan sementara untuk request; tidak disimpan sebagai dokumen, hasil permanen atau riwayat akun, termasuk ketika pengunjung sudah login. Server menghapus berkas setelah hasil selesai dikirim ke browser atau saat gagal/putus koneksi; startup membersihkan sisa akibat crash. Blob hasil di browser tersedia sampai reset/navigasi dan berkas yang diunduh ke perangkat menjadi milik pengguna. Rincian lifecycle dan batas pemulihan mengikuti [ARCHITECTURE](ARCHITECTURE.md) serta [security](security.md#penyimpanan-retensi-dan-log).
- Pratinjau sebelum diproses hanya tersedia pada alat yang mengurus halaman (T-214). Watermark & sandi, Pisah, Atur dan Nomor halaman serta mode Sisipkan menampilkan halaman dokumen. Daftar berkas pada Gabung dan gambar pada Konversi menampilkan halaman pertama tiap PDF/gambar, jumlah halaman, dan isi lengkapnya di layar penuh; semuanya dibuat di perangkat pengguna tanpa unggahan. Konversi dokumen dan Kompresi hanya menampilkan jenis, nama dan ukuran berkas sehingga berkas diunggah satu kali. Hasil PDF/gambar tetap dapat dipratinjau setelah proses. Office dan PDF terkunci pada daftar Gabung memakai ikon jenis berkas.
- Tools privat mendukung preview, background jobs, status proses, dan riwayat hasil sementara. Tidak ada pilihan menyimpan hasil ke workspace.

Atur halaman PDF dan Nomor halaman juga tersedia untuk User/Customer pada `/organizer` dan `/page-numbers`, dari sidebar/dashboard. Kemampuan dan validasi halaman mengikuti FR-01. AC: upload satu PDF; preview dapat dicoba ulang, seluruh halaman dipertahankan, urutan/rotasi valid sebelum antre job. Proses privat menghasilkan Document/Job baru di riwayat, polling/progress/download mengikuti lifecycle tools akun (TTL/recovery). Guest tetap memakai download sementara tanpa riwayat akun. Filter riwayat, monitoring Admin dan agregat analitik mengenali kedua tools. DOCX, OCR dan Markdown tidak ditambahkan ke tools ini.

### FR-02 — Kompresi dan keutuhan PPTX


- Batas unggah PPTX adalah 100 MB per berkas (diturunkan dari 200 MB pada 7 Desember 2026, T-188). Batas default Word, Excel, dan PDF adalah 35 MB; gambar adalah 12 MB. Angka ini berlaku untuk User; batas Guest lebih kecil sesuai [FR-12](#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp).
- Dukungan 100 MB berlaku pada alur kompresi PPTX. Tool lain tetap mengikuti batas batch dan preview masing-masing. Ukuran yang disebut MB pada aplikasi dihitung dengan kelipatan 1.024 × 1.024 byte.
- Validator PPTX mendukung sampai 20.000 komponen internal, bukan 20.000 slide. Batas dekompresi tetap diterapkan: total 512 MB, maksimum 200 MB per komponen, dan rasio kompresi maksimum sesuai konfigurasi.
- Mode default `balanced` mengoptimalkan JPEG/PNG dengan menjaga format, resolusi, dan transparansi. Warna atau detail gambar dapat berubah. Gambar animasi dan format yang tidak dapat dipertahankan dengan aman menggunakan data asli.
- Seluruh komponen tetap tersedia dan urutannya dipertahankan. Slide XML, teks, catatan, relasi, font, chart, embedded objects, dan media yang tidak dioptimalkan diperiksa identik dengan sumber.
- Gambar yang dioptimalkan harus lolos pemeriksaan sebelum disimpan. Hasil yang gagal verifikasi atau tidak lebih kecil dikembalikan sebagai salinan sumber.
- Mode `lossless` tersedia melalui konfigurasi backend untuk mempertahankan seluruh byte isi komponen.
- Kompresi PPTX tidak memerlukan rendering preview PDF. Semua slide diproses tanpa menghapus slide tersembunyi maupun slide yang melewati batas halaman PDF.
- UI menampilkan ukuran berkas hasil yang sebenarnya dan menyediakan unduhan PPTX. Tidak ada jaminan persentase pengurangan yang sama untuk setiap berkas.
- Upload kompresi PPTX menggunakan disk/spooling dengan chunk terbatas; file 100 MB tidak digabung menjadi satu buffer bytes pada jalur tersebut. ZIP entries besar disalin secara streaming. Optimasi gambar melewati gambar yang melampaui budget kerja dengan mempertahankan byte sumber.
- Input dengan CRC/struktur rusak tidak boleh dilaporkan sebagai kompresi berhasil. Output ditulis ke temporary file lalu dipublikasikan setelah validasi struktur, batas archive, dan integritas. Fallback hanya memakai sumber valid; kegagalan staging/commit membersihkan berkas milik operasi tersebut dan mempertahankan dokumen sumber.
- Dukungan 100 MB memerlukan seluruh jalur hosting/proxy menerima request multipart minimal 102 MB. Pengaturan aplikasi tidak dapat menaikkan hard limit platform hosting; dukungan deployment dinyatakan setelah pengujian pada environment tersebut.

### FR-03 — Autentikasi dan sesi

- Login email/password menggunakan portal terpisah untuk User dan Admin. Navigasi publik tidak mempromosikan URL login Admin.
- Registrasi hanya meminta email dan persetujuan local testing terms; field role tidak dapat digunakan untuk membuat Admin. Password beserta konfirmasinya dibuat pada halaman tautan verifikasi, oleh pemegang inbox (T-194). AC: password yang dikirim sebelum email terbukti dimiliki tidak pernah menjadi password akun; akun belum verified lama mendapat password baru saat verifikasi; reset password sekaligus menandai email verified.
- Link verifikasi dan reset password sekali pakai, kedaluwarsa dalam 30 menit, dan disimpan dalam bentuk hash.
- Verifikasi membuat sesi dan dilanjutkan ke onboarding tanpa login kedua. Onboarding mengumpulkan display name; zona waktu seluruh akun ditetapkan Asia/Jakarta (UTC+07:00) dan tidak dapat diubah.
- Access JWT default 15 menit; refresh token default 7 hari atau 30 hari dengan Remember me. Refresh token dirotasi secara atomik, memiliki absolute expiry, dan disimpan sebagai hash.
- Penggunaan ulang refresh token yang sudah dicabut membatalkan sesi akun. Logout dan reset password mencabut akses seluruh perangkat.
- Browser menggunakan HttpOnly cookies serta pemeriksaan CSRF yang terikat pada sesi; login dan registrasi menggunakan pre-session binding. AuthContext menyimpan profil, bukan raw token. Token localStorage lama dibersihkan.
- Cookie CSRF lama setelah restart/pergantian mode tidak boleh menghalangi login atau pemulihan refresh yang masih valid. Client memperbarui CSRF sebelum mutation auth, tetap menolak origin/token tidak sah dan tidak mengirim mutation bila pembaruan token gagal. Tidak meminta pengguna menghapus cookies atau mengubah password untuk kondisi tersebut.
- Register, kirim ulang verifikasi dan lupa password membalas pesan generik yang sama tanpa menunggu pemeriksaan akun atau pengiriman email (T-196). AC: akun ada/tidak ada dan SMTP lambat/gagal tidak mengubah status, isi atau lama respons secara berarti; maksimum 3 permintaan email per alamat dan jenis per 15 menit, selebihnya diabaikan diam-diam dan tautan terakhir tetap berlaku.
- Percobaan login gagal dibatasi per alamat email, tidak bergantung pada IP pengirim: maksimum 10 per 15 menit (T-195). AC: mengganti header/IP tidak memberi kuota baru; email terdaftar dan tidak terdaftar diperlakukan sama; login berhasil atau reset password menghapus hitungan.
- Role dan status akun diperiksa melalui database. Bearer authentication tetap didukung untuk client internal dan pengujian.
- Milestone pematangan auth mewajibkan JWT cookie/Bearer memiliki session ID, issuer/audience dan penanda access token yang valid. Sessionless JWT lama ditolak; client internal harus memakai token dari sesi yang tercatat. Akun belum verified, sesi dicabut/kedaluwarsa, dan token_version lama ditolak.
- Logout dengan refresh token yang dikenal dan belum kedaluwarsa mencabut seluruh sesi, termasuk jika token baru saja dirotasi. Tanpa bukti sesi tersebut, respons hanya menyatakan cookie browser dibersihkan. Refresh/logout/reset/suspend memakai account lock yang konsisten; akses yang sudah dicabut tidak dipulihkan oleh refresh bersamaan.
- Profil menyediakan display name dan informasi zona waktu tetap `(UTC+07:00) Bangkok, Hanoi, Jakarta`. AC: User/Admin tidak dapat memilih zona lain; API profile menerima Asia/Jakarta atau default jika field dihilangkan, menolak nilai lain tanpa perubahan sebagian. Akun lama dinormalisasi ke Asia/Jakarta tanpa menggeser timestamp tersimpan. Pengaturan profil saat ini tidak menyediakan perubahan email, penghapusan akun, atau pengaturan password mandiri selain reset melalui email.
- Email lokal ditangkap dalam direktori `.local-mail` yang diabaikan Git dan dibaca melalui loopback port 8025. Di production email dikirim lewat Brevo (T-191).
- **Status tampilan (T-211).** Login Google disembunyikan dari halaman masuk, daftar, profil awal dan pengaturan sampai tersedia untuk publik. Backend dan aturannya di bawah tetap ada; tampilan dinyalakan kembali lewat `showGoogle` pada `lib/google-auth.ts`.
- Login Google lokal menggunakan OpenID Connect authorization code dengan scope `openid email profile`, hanya pada environment development dan origin loopback. Tombol tersedia pada login/registrasi User bila tiga konfigurasi Google lengkap. Tombol Google langsung memulai login tanpa checkbox persetujuan atau Remember me tambahan. Sesi Google memakai durasi standar SmartDoc (default 7 hari); persetujuan pada registrasi email/password tetap mengikuti alurnya sendiri. Batal/gagal tidak membuat akun atau sesi sukses.
- Identitas Google dikenali melalui `sub` terverifikasi, bukan kecocokan email. Akun baru ber-role User dan email verified dari ID token valid; sebelum onboarding selesai, User wajib membuat password SmartDoc beserta konfirmasi selain nama; zona waktu ditetapkan otomatis. Password ini terpisah dari Google dan memungkinkan login email/password dengan alamat email Google yang sama. Akun Google lama yang sudah menyelesaikan nama/timezone tetapi belum mempunyai password juga diarahkan ke personalisasi pada login berikutnya. Sebelum password dibuat, login password ditolak; reset email tetap tersedia sebagai pemulihan. Login password pada akun tanpa password ditolak dengan pesan generik.
- Email yang sudah dimiliki akun lain tidak otomatis ditautkan. Pengguna masuk dengan metode akun lama, lalu menghubungkan Google secara eksplisit pada profil. Linking memerlukan sesi browser aktif yang sama, email Google sama dengan email akun, dan identitas Google belum dimiliki akun lain. Akun inactive/unverified, role Admin, sesi revoked/expired, atau perubahan token version ditolak. Tidak mengubah role, email, dokumen atau password akun lama; unlink dan Google Admin login di luar scope.
- AC Google: callback bound pada browser, sekali pakai dan berumur lima menit; code/ID token/state yang salah, replay, nonce/issuer/audience/signature salah, email belum verified serta provider error gagal aman. Sukses memakai sesi/cookies/CSRF SmartDoc dan routing onboarding/dashboard yang ada. Deployment Vercel dan login interaktif Google nyata dibuktikan terpisah dari pengujian provider sintetis.
- Migration 006 mempertahankan akses akun lama dengan menandainya verified dan membatalkan JWT lama. Akun baru wajib memverifikasi email.

### FR-04 — Penyimpanan dokumen (dihapus)

Status 2 Desember 2026: atas keputusan pengguna, SmartDoc fokus ke tools. Penyimpanan dokumen permanen dihapus seluruhnya: Dokumen Saya (`/dokumen`, `/dokumen/[id]`), folder, upload ke workspace, pratinjau/detail dokumen tersimpan, pilihan "Simpan hasil ke workspace", pemrosesan dokumen tersimpan tanpa upload ulang, serta kuota storage akun. Hasil tools privat selalu bersifat sementara dan tersedia di Riwayat Dokumen sampai masa berlaku (`TEMP_FILE_TTL_HOURS`) berakhir.

Acceptance criteria penghapusan:

- Route `/api/workspace/*` dan `POST /api/documents/{id}/save` tidak terdaftar (404/405 standar). Tools tidak lagi menerima `source_document_id(s)` maupun `save_to_workspace`; hanya berkas upload yang diproses.
- Halaman `/dokumen` dan `/dokumen/[id]` tidak ada (404); sidebar, dashboard, tools dan riwayat tidak menautkan ke halaman tersebut maupun menawarkan simpan hasil.
- Kuota storage tidak lagi ditampilkan atau diatur pada profil, dashboard, maupun Admin; perubahan akun Admin hanya mencakup status aktif.
- Migration baru menghapus tabel `folders`, kolom penyimpanan dokumen (`folder_id`, `is_saved`, `save_requested`, `stored_size_bytes`) dan `users.storage_quota_mb`. Sebelum kolom dihapus, dokumen tersimpan diberi masa berlaku yang sudah lewat sehingga cleanup startup menghapus berkas fisiknya; dokumen upload workspace tidak tampil di riwayat. Data tersimpan tidak dipulihkan dan migration historis tidak ditulis ulang.
- Riwayat Dokumen, unduh ulang hasil sementara, hard delete riwayat, batch download, rename, recovery job dan tools tetap berfungsi.

### FR-05 — Tugas, event, kalender, dan pengingat (dihapus)

Status 2 Desember 2026: atas keputusan pengguna, kalender beserta tugas, event, kategori agenda, lampiran dokumen pada agenda dan pengingat dashboard dihapus seluruhnya.

Acceptance criteria penghapusan:

- Route `/api/workspace/items*`, `/api/workspace/categories*` dan `/api/workspace/summary` tidak terdaftar; halaman `/kalender` dan `/tugas` tidak ada (404).
- Sidebar dan dashboard tidak menampilkan kalender, tugas aktif, atau pengingat. Dashboard berisi sapaan, tautan Riwayat Dokumen dan pintasan tools.
- Migration baru menghapus tabel `workspace_items` dan `agenda_categories` beserta isinya; hard delete dokumen tidak lagi menyentuh agenda.

### FR-06 — Aktivitas dokumen

- Tombol Hapus pada Riwayat Dokumen kini hard delete: hapus berkas fisik, record dokumen, jobs dan document_audit terkait, sehingga tidak muncul kembali setelah refresh. Berlaku single/batch melalui endpoint khusus permanent, owner/CSRF dan validasi seluruh target sebelum unlink; proses aktif ditolak 409. Metadata umum di luar relasi dokumen tidak disentuh. Konfirmasi menyatakan tidak dapat dipulihkan.


- API aktivitas dokumen menyediakan riwayat milik sendiri dengan pagination; tidak ada panel UI. Jenis aktivitas aktif: rename, penghapusan/kedaluwarsa berkas, dan proses queued/started/finished. Event lama (upload, perpindahan folder, save) tetap terbaca tanpa diubah.
- Event berisi ID, action, outcome, waktu UTC, dan failure code yang diizinkan. System transitions tidak memiliki human actor ID. Isi dokumen, nama, password, token, dan raw engine error tidak disimpan.
- Perubahan yang committed dan audit event terkait menggunakan transaksi yang sama. Process failure dan interrupted recovery dicatat.
- Aktivitas pemrosesan melekat pada dokumen hasil. Penghapusan berkas mempertahankan audit/history. Tidak ada endpoint untuk mengedit audit atau mengisi aktivitas lama secara fiktif.
- Migration 011 menyediakan `document_audit`. Log ini tidak mencakup semua permintaan ditolak, download/read, atau seluruh kegagalan infrastruktur, dan bukan external compliance log yang tamper-proof.

### FR-07 — Administrasi

- Dashboard analitik Admin memakai agregat anonim independen dari dokumen/job/tiket: per tanggal UTC, metric, tool/channel dan jumlah. Grafik aktivitas dan total proses/berhasil/gagal, pendaftaran User, tiket dibuat serta transisi penyelesaian/penutupan paksa tidak berkurang akibat hard delete. Akun, antrean dan status tiket aktif tetap dihitung dari data terkini. Filter periode 7/30/90 hari dan channel seluruh/workspace/Guest tersedia. Angka grafik muncul per hari saat disentuh kursor, diketuk atau dengan keyboard, dan tersedia sebagai tabel untuk pembaca layar; empty/error/loading dibedakan.
- Proses workspace dihitung saat job dibuat; hasil dicatat paling banyak sekali per job (termasuk recovery). Semua hitungan proses mengikuti tanggal pembuatan job (cohort), sehingga hasil yang selesai belakangan memperbarui tanggal awal. Retry transaksi tidak menggandakan hitungan. Registrasi dihitung saat akun User dibuat (bukan login/verifikasi); tiket dibuat idempotent tidak dihitung ulang. Penyelesaian tiket merupakan jumlah transisi, termasuk penyelesaian ulang setelah reopen.
- Guest dihitung anonim saat percobaan engine selesai (total + sukses/gagal dalam satu transaksi terpisah); validasi input/preview/rate-limit bukan penggunaan engine. Tidak membuat Doc/Job/history akun. Gangguan pencatatan Guest tidak menggagalkan unduhan yang berhasil, sehingga cakupan Guest bersifat best effort dan dimulai saat migrasi agregat diterapkan. Migrasi hanya merangkum job/User/tiket/event yang masih ada, tanpa menebak data yang sudah dihapus. Catatan cakupan dan tanggal UTC tidak ditampilkan di dashboard atas permintaan pengguna (T-218); penjelasannya ada pada bagian ini.


- Admin masuk ke `/administration` dengan navigasi dashboard, users, monitoring proses, health, audit, settings, dan profil sendiri. User ditolak dari area serta API Admin.
- Daftar akun menampilkan nama, email dan tanggal daftar, terbaru lebih dulu; mendukung pencarian nama atau email, filter Nonaktif dan Belum verifikasi beserta jumlahnya, pagination 10 record, dan pagination controls hanya jika hasil melebihi 10 record. Lencana hanya muncul untuk keadaan yang tidak biasa (Admin, nonaktif, belum verifikasi) (T-219).
- Baris dan email berupa teks. Action icon membuka detail akun dengan nama, email, role, status, verifikasi, waktu registrasi, dan onboarding.
- Admin dapat mengaktifkan/suspend User dan mencabut sesi. Suspend mengunci akun dan mencabut sesi; akun Admin tidak dapat disuspend melalui panel ini. Perubahan role dan provisioning Admin menggunakan CLI.
- Perubahan status wajib membawa snapshot `expected` dari status aktif saat form dibaca. Server membandingkannya sesudah account lock; bila berubah, kembalikan 409 tanpa perubahan akun/sesi atau audit keberhasilan. P2 mencatat event kegagalan terpisah. Payload tanpa snapshot atau masih membawa field kuota ditolak 422. UI memblokir simpan sampai reload berhasil dan meminta peninjauan status terbaru agar reload tidak mengaktifkan kembali akun secara diam-diam. Aktivasi/deaktivasi yang disengaja memerlukan konfirmasi.
- Dokumen, password, hash password, dan session token tidak ditampilkan.
- Monitoring proses dan audit menggunakan pagination 25 record. Monitoring awal menampilkan seluruh proses aktif; history mendukung 24 jam, 7 hari, dan all-time berdasarkan creation time, serta filter feature/status. Refresh berjalan tiap 15 detik selama tampilan terlihat.
- Metadata proses mencakup ID, feature/status, progress, UTC timestamps, durasi, dan generic failure code. Tidak ada linkage pengguna/dokumen, nama, path, raw error, preview, atau download dokumen pengguna lain.
- Health memeriksa backend/database, storage availability/free space/write permissions, serta engine discovery. Engine discovery tidak menjamin setiap konversi berhasil.
- Settings hanya memperlihatkan konfigurasi yang diizinkan dan bersifat read-only. Perubahan dilakukan melalui environment/deployment.
- Audit keamanan mencatat login password User/Admin berhasil/gagal, penolakan akses API Admin, serta perubahan status akun/pencabutan sesi berhasil/gagal (event kuota lama tetap terbaca). Perubahan berhasil menyimpan nilai sebelum/sesudah dalam transaksi yang sama; konflik tidak mengubah akun atau mencatat keberhasilan, tetapi mencatat kegagalan terpisah. Event memuat waktu UTC, correlation ID buatan server, outcome dan kode alasan aman; tidak menyimpan email yang dicoba, IP mentah, credentials, query/body atau isi dokumen. Filter audit: waktu UTC, UUID aktor/target, aksi dan outcome, pagination 25 record. Log lama tetap terbaca tanpa mengarang nilai sebelum perubahan. Retensi 90 hari; panel tidak menyediakan edit/hapus log. Metrik hanya berasal dari workspace yang tercatat; penggunaan Guest tidak direkayasa menjadi history atau statistik.

### FR-08 — Success handling

- Pemilihan berkas privat pada splitter/merger memakai satu request info yang juga menyediakan preview; uploader memakai hasil yang sama dan tidak mengunggah ulang untuk thumbnail. Preview gagal tetap mempertahankan berkas dan menyediakan retry eksplisit. Lifecycle submit/job/result pada lima tools dikelola controller bersama dengan perilaku pemulihan tahap 2 tetap berlaku.

- Tahap 2 lintas fitur: kegagalan membaca status tidak menyatakan job gagal. Retry polling hanya membaca `job_id` yang sama; menutup feedback gangguan melepas loading tanpa membatalkan job backend. Permintaan proses baru diblokir saat submit atau job yang diketahui belum terminal; submit dengan hasil tidak pasti mengarahkan pengguna memeriksa riwayat sebelum mengulang. HTTP 202 tanpa identifier job/dokumen yang valid tidak dianggap proses yang dapat dipantau.
- Form Guest memakai penjaga submit sinkron. Gangguan koneksi, respons 5xx, atau hasil binary yang tidak dapat dikonfirmasi tidak menawarkan pengiriman ulang langsung; pengguna diberi tahu status belum pasti dan dapat mengosongkan form secara eksplisit untuk pekerjaan baru. Guest tetap tidak mempunyai job/history akun.
- Timestamp API dinyatakan dalam UTC dengan akhiran `Z`, termasuk job dan dokumen; nilai naive database ditafsirkan sebagai UTC. Error job memakai kode/pesan publik yang aman, termasuk record lama. Berkas kerja/hasil parsial milik operasi yang gagal dibersihkan sesudah engine berhenti. Nama hasil converter mengikuti `custom_title` untuk satu maupun banyak input dan ekstensi hasil aktual.

- Login berhasil mengarahkan ke onboarding atau halaman sesuai role. Registrasi dan permintaan email memakai konfirmasi generik yang tidak mengungkap keberadaan akun. Reset password menampilkan konfirmasi dan action login; verifikasi email serta penyimpanan profil memberikan feedback setelah respons valid.
- Hasil aksi, berhasil maupun gagal, ditampilkan sebagai modal dengan gambar statusnya setelah API memberi jawaban (T-220), termasuk masuk, daftar, simpan, hapus, tiket, administrasi, dan selesai/gagalnya proses dokumen. Kesalahan isian tetap di dekat kolomnya, kegagalan memuat data tetap di halaman, dan balasan tiket yang terkirim cukup terlihat di percakapan. Informasi singkat seperti unduhan dimulai memakai toast. Form tetap dapat diperbaiki bila gagal; loading mencegah submit berulang. Pembacaan data tidak memicu toast sukses.
- HTTP 200/201 dengan envelope `success: true` atau respons 204 yang sah dapat mengonfirmasi mutation selesai. HTTP 202 berarti diterima untuk diproses dan tidak boleh dianggap selesai. Respons malformed atau `success: false` tidak menampilkan keberhasilan.
- Private job baru berhasil bila status `done`, output berukuran positif, dan `download_available: true`. Hasil tidak tersedia menampilkan penjelasan tanpa download sukses palsu. Guest baru menampilkan hasil setelah menerima binary berkas yang tidak kosong.
- Progress yang ditampilkan berasal dari API ketika valid; pending/Guest atau nilai yang belum tersedia memakai indikator indeterminate tanpa persentase buatan. Durasi berjalan tidak menjadi dasar klaim persentase atau tahap engine.
- Panel hasil menampilkan ukuran aktual, action download, serta masa berlaku hasil sementara. Download hanya menyatakan unduhan dimulai; aplikasi tidak mengklaim berkas sudah tersimpan di perangkat. Tidak dibuat halaman HTTP 200 khusus.

Acceptance criteria: uji respons selesai, accepted, gagal, malformed, job pending/done tanpa output, dan output siap. Toast tidak memblokir halaman atau mengambil fokus; modal hasil dapat ditutup dengan tombol, Escape atau klik di luar, lalu fokus kembali ke pemicunya. Verifikasi UI memakai data sintetis tanpa mengubah akun/dokumen pengguna.

### FR-09 — Pusat bantuan dan feedback (MVP)

- User aktif/verified yang sudah login memiliki menu Pusat Bantuan: daftar/detail tiket sendiri, buat tiket dan balas teks. Guest tidak dapat mengirim; Admin mengakses antrean Bantuan & Feedback dan seluruh percakapan yang sengaja dikirim melalui fitur ini. Hak ini tidak memberi akses dokumen pengguna.
- Pembuatan tiket oleh User/customer dibuka lewat tombol Buat tiket di header daftar Pusat Bantuan dan ditampilkan dalam modal. Tutup/buka ulang mempertahankan draft selama halaman masih terbuka. Pengiriman aktif tidak dapat ditutup; hasil belum pasti mempertahankan payload/nonce untuk retry yang sama dan pengguna dapat menutup modal untuk memeriksa daftar. Keberhasilan mengarahkan ke detail tiket yang dibuat. Admin tidak menampilkan tombol/form pembuatan tiket.
- Tiket memiliki nomor referensi SD-, judul 3–160 karakter, jenis kendala/pertanyaan/saran, pesan awal 1–5.000 karakter dan empat status alur normal: To Do, In Progress, In Review, Done; penutupan administratif tambahan dijelaskan di bawah. Tiket baru masuk To Do; label yang sama dipakai pada daftar, filter, detail dan kontrol tindakan kedua role. Input dipangkas dan whitespace-only ditolak; payload tambahan ditolak. Tidak ada lampiran, HTML/Markdown aktif, email/push eksternal, assignment atau edit/hapus pesan pada MVP.
- Admin mencari berdasarkan judul/nomor/email pengirim, memfilter jenis/status/belum dibaca dan membuka detail untuk membalas atau mengubah status. User memiliki pencarian judul/nomor dan filter yang sama tanpa pencarian email akun lain. Daftar memakai 20 tiket/halaman; detail memuat 50 pesan terbaru dan menyediakan pesan sebelumnya.
- Percakapan detail memakai bubble chat dengan Admin selalu di kiri dan pelapor/customer selalu di kanan pada kedua role. Label peran, penanda Anda, waktu dan isi pesan tetap terlihat; arah tidak bergantung pada siapa yang sedang login. Composer balasan menyatu di bawah pesan pada panel Percakapan, dengan input pesan dan tombol Kirim balasan. Pengiriman kosong/whitespace diblokir, newline tetap didukung, dan aturan draft/retry/nonce serta penutupan Done/Ditutup paksa tetap berlaku.
- Alur status melalui tindakan eksplisit: customer membuat tiket To Do; Admin memilih Mulai kerjakan (To Do → In Progress), kemudian Ajukan review (In Progress → In Review); hanya customer pemilik memilih Setujui & selesaikan (In Review → Done) atau Perlu perbaikan (In Review → In Progress). Admin tidak dapat menandai Done atau mengubah keputusan review customer. Balasan kedua role tidak mengubah status. Customer pemilik tetap dapat membuka kembali Done → In Progress dengan batas tiket aktif yang sama; Admin tidak dapat membuka kembali tiket Done. Balasan baru pada Done ditolak 409, replay nonce yang sudah berhasil tetap dapat dipulihkan. Done pada saran berarti tanggapan diterima/ditutup customer, bukan janji implementasi. Tidak menambah assignment atau persetujuan otomatis. Tiket/riwayat lama dipertahankan; aturan baru berlaku untuk tindakan berikutnya dan tidak merekayasa persetujuan customer pada riwayat lama.
- Badge menu menghitung tiket dengan pesan lawan bicara yang belum dibaca, terpisah per akun Admin/User. Status berubah saja tidak menambah unread. Membuka detail mengakui hanya sequence pesan yang benar-benar ditampilkan saat dokumen browser terlihat; pesan lebih baru yang belum ditampilkan tetap unread. Daftar tidak menandai baca. Refresh ringan hanya saat tab terlihat, maksimal setiap 30 detik, dan tidak menambah proses/background worker.
- Maksimum 10 tiket belum selesai per User dan 200 pesan per tiket; pembuatan 5/jam per akun, balasan 20/menit per akun. Batas ini melengkapi rate limit default. Tiket/pesan menggunakan nonce UUID untuk retry idempotent: nonce dan isi sama mengembalikan hasil lama; nonce sama dengan isi berbeda ditolak 409. Status memakai expected_version, konflik mengharuskan reload tanpa menghapus draft.
- AC: identitas pengirim ditentukan server; owner isolation dan Admin scope diperiksa untuk list/detail/reply/read/reopen/count. Pesan serta perubahan status/counter/audit riwayat disimpan atomik. Retry tidak menggandakan tiket/pesan. Loading/error/empty/retry, konflik, status selesai/reopen, pagination, unread lintas Admin, perubahan bersamaan dan redaksi log diverifikasi. Tidak mengubah keberhasilan pengiriman menjadi palsu saat jaringan terputus; draft dipertahankan.
- Riwayat status tetap dicatat backend untuk aktor, status sebelum/sesudah dan waktu tanpa menyalin isi percakapan ke log audit umum, tetapi tidak ditampilkan pada halaman detail User/Admin. Event historis dipertahankan sampai Admin menghapus tiket secara permanen melalui aturan di bawah. Tiket tidak dihapus otomatis pada MVP; kebijakan retensi/arsip produksi perlu ditetapkan sebelum rilis publik.

- Admin memiliki tombol Aksi pada detail dan setiap kartu tiket pada daftar Admin: Tutup paksa tersedia hanya pada To Do/In Progress/In Review dan mengubah status menjadi `force_closed` (Ditutup paksa), terpisah dari persetujuan Done customer. Penutupan ini tidak dapat dibuka kembali dan menolak balasan baru kedua role; replay nonce pesan yang sudah berhasil tetap dapat dipulihkan. Done serta Ditutup paksa tidak dihitung dalam batas 10 tiket aktif. Empat status alur normal tetap, dengan Ditutup paksa sebagai hasil penutupan administratif tambahan yang juga tersedia pada filter/badge.
- Hanya Admin dapat memilih Hapus permanen, hanya ketika status Done atau Ditutup paksa. Tidak ada soft delete/arsip/sampah. Setelah konfirmasi eksplisit, tiket beserta seluruh pesan, read receipts dan status events dihapus atomik dari database aplikasi, hilang dari daftar/counter kedua role dan detail mengembalikan 404. Tindakan ini tidak menghapus akun atau data lain; kebijakan backup produksi tetap mengikuti kebijakan retensi rilis.
- AC tindakan Admin: server memeriksa role, status terkini dan expected_version dengan owner-before-ticket lock; status aktif tidak dapat dihapus, stale snapshot ditolak 409 dan User tidak mendapat hak tutup paksa/hapus walau mengirim request buatan. Dialog menjelaskan dampak, dapat dibatalkan sebelum pengiriman dan menolak double submit; error mempertahankan konteks, outcome unknown meminta pemeriksaan ulang tanpa mengulang tindakan otomatis. Race dengan reply/reopen/read tidak meninggalkan orphan atau menghapus tiket yang telah dibuka kembali. Penghapusan gagal harus rollback seluruh data tiket, tanpa mencatat isi percakapan ke log.

### FR-10 — AI Summary (dihapus)

Status 2 Desember 2026: atas keputusan pengguna, fitur AI Summary dihapus seluruhnya, termasuk panel pada detail dokumen, API analisis/ringkasan/kuota, kredit harian, integrasi Google Gemini serta web uji AI lokal. SmartDoc tidak menganalisis atau meringkas isi dokumen dan tidak mengirim isi dokumen ke provider AI. Batas upload PDF workspace 150 halaman yang diputuskan pada T-168 ikut berakhir bersama upload workspace ([FR-04](#fr-04--penyimpanan-dokumen-dihapus)). Riwayat rancangan lama tersedia pada git history dan [task AI](task.md#ai-summary-bertahap).

Acceptance criteria penghapusan:

- Route `/api/documents/{id}/analyze`, `/api/documents/{id}/summary`, `/api/document-analyses/*` dan `/api/ai/*` tidak terdaftar; request ke path tersebut mendapat respons 404/405 standar.
- Detail `/dokumen/[id]` tidak menampilkan panel AI dan tidak ada banner mode uji AI pada halaman mana pun.
- Backend tidak memiliki setting `GEMINI_API_KEY`/`AI_*` maupun dependency `google-genai`; variabel lama pada `.env` diabaikan tanpa menggagalkan startup.
- Database diturunkan dari tabel AI melalui migration baru; migration historis tidak ditulis ulang.
- Penghapusan file/batch/folder/permanen dan admission job tetap berfungsi tanpa guard AI.

### FR-11 — Nilai akun berbasis tools (MVP)

Keputusan pengguna 2 Desember 2026: setelah penyimpanan dan kalender dihapus, akun dibedakan dari Guest melalui empat MVP berikut. Sejak [FR-12](#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp), batas ukuran berkas Guest lebih kecil daripada User; kartu ajakan Guest boleh menyebut batas berkas lebih besar untuk akun.

- **Ajakan Guest ke akun.** Panel hasil tools Guest menampilkan kartu ringkas untuk pengunjung yang belum login: proses di latar belakang dengan status, riwayat unduh ulang selama masa berlaku hasil, lanjutkan hasil ke tool lain, kompres banyak berkas sekaligus, dan preset watermark. Kartu berisi action Daftar dan Masuk. Pengunjung yang sudah login tidak melihat kartu ini. AC: hanya manfaat yang tersedia disebut; tidak menghalangi unduhan Guest; tidak menambah tracking baru.
- **Proses berantai.** Hasil tools privat milik sendiri yang berstatus selesai dan belum kedaluwarsa dapat langsung dipakai sebagai input tool lain melalui field `source_result_id`, tanpa unduh dan upload ulang. MVP target: Kompresi, Watermark & sandi, Atur halaman PDF dan Nomor halaman; tautan hanya ditawarkan bila format hasil cocok (PDF untuk keempatnya; DOCX/XLSX/PPTX/JPG/PNG untuk Kompresi; DOCX untuk Watermark). Hasil sumber tidak diubah dan hasil baru menjadi dokumen baru di riwayat. AC: sumber milik akun lain/Admin, belum selesai, kedaluwarsa, dihapus atau ZIP ditolak tanpa membuat job; batas berkas tool tetap berlaku; ini bukan penyimpanan permanen.
- **Kompres banyak berkas.** Halaman Kompresi menyediakan mode banyak berkas: maksimal 10 berkas per antrean, diproses berurutan sebagai job terpisah (tetap mengikuti admission dua job aktif per akun), status per berkas, lalu Unduh semua sebagai ZIP melalui batch download yang sudah ada. AC: kegagalan satu berkas tidak menghentikan berkas berikutnya dan ditampilkan per berkas; tidak ada klaim persentase buatan; tombol dikunci selama antrean berjalan.
- **Preset watermark per akun.** User dapat menyimpan maksimal 10 preset watermark berisi nama (1–50 karakter), teks (1–200), opacity 0,1–0,8, sudut 45/0/−45 dan warna hex; menerapkan preset mengisi form dan dapat dihapus. Kata sandi PDF tidak pernah disimpan dalam preset. AC: preset hanya terlihat oleh pemiliknya, termasuk terhadap Admin; nama duplikat per akun ditolak 409; input tambahan ditolak 422.

- **Hasil terakhir di beranda akun (T-198).** Halaman pertama setelah login menampilkan sampai empat hasil terbaru milik sendiri dengan status dan tombol unduh bila masih tersedia, memakai API riwayat yang ada. AC: memuat, gagal dan kosong dibedakan; hasil kedaluwarsa tidak menawarkan unduhan.

### FR-12 — Batas berkas Guest/User dan kuota Riwayat (MVP)

Keputusan pengguna 7 Desember 2026 (opsi A): Guest dibatasi lebih ketat daripada User yang login, mengikuti pola layanan sejenis (paket gratis terbatas, akun lebih longgar). Batas User tidak berubah. Ukuran MB dihitung 1.024 × 1.024 byte.

| Batas per proses | Guest (`/api/guest/*`, termasuk preview) | User (tools privat) |
| --- | --- | --- |
| PDF, DOCX, XLSX per berkas | 10 MB | 35 MB |
| Gambar JPG/PNG per berkas | 5 MB | 12 MB |
| PPTX per berkas | 25 MB (termasuk kompresi) | 35 MB; 100 MB khusus kompresi |
| Total satu proses (batch) | 10 MB; kompresi PPTX mengikuti batas PPTX Guest | 35 MB; kompresi PPTX 100 MB |

- Batas Guest berlaku pada seluruh endpoint publik `/api/guest/*`, termasuk bila pengunjung sedang login, karena jalur Guest tidak membuat riwayat. Batas halaman PDF, dimensi gambar, jumlah berkas dan validasi isi tetap sama untuk keduanya.
- Konfigurasi Guest tidak boleh melebihi batas User yang setara; startup menolak konfigurasi yang tidak konsisten.
- Kuota Riwayat Dokumen: **250 MB per akun User**, dihitung dari jumlah ukuran hasil (`output_size`) dokumen milik akun yang berstatus selesai dan masih dapat diunduh (belum kedaluwarsa, belum dihapus). Input yang sedang diproses dan hasil yang sudah kedaluwarsa/dihapus tidak dihitung. Guest tidak memiliki riwayat sehingga tidak memiliki kuota.
- Saat admission proses privat baru (termasuk proses berantai dan setiap berkas pada kompres banyak berkas), bila pemakaian sudah mencapai atau melebihi kuota, server menolak dengan HTTP 409 dan pesan yang menyebut pemakaian serta cara membebaskan ruang (hapus riwayat lama atau tunggu masa berlaku 24 jam berakhir), tanpa membuat dokumen atau job. Hasil yang tidak pernah dihapus otomatis untuk memenuhi kuota.
- Ukuran hasil baru diketahui setelah proses selesai, sehingga satu hasil terakhir dapat membuat pemakaian sedikit melebihi 250 MB; proses berikutnya ditolak sampai pemakaian turun di bawah kuota.
- Riwayat Dokumen menampilkan pemakaian `terpakai / 250 MB` dari API. Panduan & Batasan tools Guest menampilkan batas Guest; kartu ajakan Guest boleh menyebut batas berkas lebih besar untuk akun.

Acceptance criteria:

- Upload Guest yang melewati batas Guest (per berkas atau total) ditolak 413 sebelum diproses dan berkas sementara dibersihkan; ukuran tepat pada batas diterima. Upload User dengan ukuran yang sama tetap diterima sesuai batas User.
- Proses privat ditolak 409 saat pemakaian ≥ 250 MB dan diterima kembali setelah riwayat dihapus atau kedaluwarsa; akun lain tidak terpengaruh. Hasil milik akun lain tidak ikut dihitung.
- `GET /api/documents` mengembalikan `history_quota` berisi `used_bytes` dan `limit_bytes`; UI Riwayat menampilkan nilai tersebut tanpa angka buatan.
- Validasi frontend Guest memakai batas Guest dan validasi frontend User memakai batas User, dengan pesan berbahasa Indonesia; validasi server tetap menjadi acuan.

## 6. Non-Functional Requirements

### Halaman error tahap awal

Tersedia halaman 404 untuk URL tidak dikenal, 403 untuk akses halaman privat yang tidak diizinkan, 500 untuk render error tak terduga, dan 503 untuk layanan tidak tersedia saat memeriksa sesi. Pesan memakai bahasa Indonesia, tidak menampilkan raw exception, dan menyediakan navigasi aman serta retry yang relevan. Retry halaman hanya mengulang pembacaan/rendering, bukan mengirim ulang upload atau processing job.

401 tetap memakai refresh session lalu login bila sesi tidak valid. Kegagalan jaringan tidak menghapus profil/cookies atau dialihkan ke login seolah credentials salah. Ketidaksesuaian role menampilkan 403 tanpa memasang isi halaman privat. Onboarding tetap mengikuti alur yang ada. Error form/aksi seperti 400/413/422/429 serta halaman 504 khusus berada di luar tahap ini.

URL bantuan `/akses-ditolak` dan `/layanan-tidak-tersedia` menyediakan tampilan error publik. Status tersebut pada UI bukan penggantian HTTP status dari API; error yang terjadi setelah client navigation/streaming tidak dapat mengubah status HTTP dokumen yang sudah terkirim.

Kontrol keamanan pendukung dijelaskan di [security.md](security.md).

| ID | Aspek | Kebutuhan dan batas yang berlaku |
| --- | --- | --- |
| NFR-01 | Security dan privacy | Otorisasi kepemilikan berlaku untuk read, download, mutation, dan delete hasil pemrosesan. Admin tidak memiliki content bypass. Cookie mutations memerlukan CSRF; sesi yang dicabut tidak dapat mengakses resource pribadi. |
| NFR-02 | Data integrity | Semua layar membaca data API/database yang sebenarnya. Data kosong menampilkan empty state; kegagalan menampilkan error. Tidak ada dummy account, customer, metrik, atau fallback activity dalam aplikasi lokal. |
| NFR-03 | Document fidelity | Output wajib tersedia dan tidak kosong. Slide/objek PPTX dipertahankan; hasil yang gagal verifikasi menggunakan sumber asli. Output parsial dari job belum selesai tidak dapat diunduh. |
| NFR-04 | Resource limits | Satu backend per database, tiga execution slots, default maksimum dua job pending/processing per akun dan dua belas global, rate limits, batas request/file/page/image/archive, serta pemeriksaan free disk diterapkan. |
| NFR-05 | Reliability | Engine CPU berjalan dalam disposable Python processes. Timeout/cancellation menghentikan proses sebelum cleanup. Windows memakai Job Objects; Linux memakai process groups. |
| NFR-06 | Recovery | Restart menandai proses terputus sebagai gagal; working files memperoleh TTL. Tidak ada automatic resume, retry terdistribusi, atau durable queue. |
| NFR-07 | Usability | Tersedia loading, error, empty state, dan status hasil. Layout mendukung desktop/mobile serta alternatif keyboard untuk interaksi drag-and-drop. Validasi browser melengkapi validasi backend. |
| NFR-08 | Observability | Status proses dan audit menggunakan metadata yang diizinkan dan kode kegagalan yang aman. Secret dan raw token tidak masuk JSON response atau log aktivitas. Penghapusan filesystem dan database commit tetap memiliki batas transaksi fisik. |
| NFR-09 | Maintainability | Frontend memakai Next.js/React/TypeScript; backend memakai FastAPI, SQLAlchemy, PostgreSQL, dan Alembic. Otorisasi, lifecycle job, validasi, serta transport sesi dipusatkan dalam modul bersama. |
| NFR-10 | Test isolation | Integration tests menggunakan disposable PostgreSQL database dan temporary storage melalui `run_tests.py`. Fixtures tidak mengisi database aplikasi. Verifikasi rilis mencakup browser/accessibility, load, disk-full, Linux process-group, dan production deployment; status penyelesaiannya dicatat pada task.md. |

Gap yang masih terbuka mencakup redaksi log operasional, kontrak respons di luar cakupan tools tahap 2, dan deadline seluruh pipeline Guest. Tahap 2 menangani pesan job publik, UTC timestamp, serta cleanup staging/hasil parsial; bukti dan batas verifikasinya mengikuti [task.md](task.md). Requirement keamanan, reliability, dan observability tetap berlaku.

## 7. Scope

### In scope — baseline lokal

Scope aktif mencakup tujuh document tools publik dan lima tools privat, autentikasi email/password serta Google lokal, verifikasi/reset lokal, onboarding, riwayat hasil sementara/audit, Pusat Bantuan, MVP nilai akun [FR-11](#fr-11--nilai-akun-berbasis-tools-mvp), serta console Admin yang dibatasi privacy.

Kompresi Seimbang PPTX hingga batas unggah 100 MB termasuk scope aktif. Produk tidak menjanjikan persentase pengurangan tetap.

Baseline lokal ini menjadi acuan pemecahan pekerjaan. Fase MVP atau rilis berikutnya tidak boleh memasukkan fitur deferred tanpa keputusan scope baru.

### Out of scope / deferred

AI Summary, OCR AI, chat/RAG dan seluruh integrasi provider AI tidak termasuk scope produk; fitur AI Summary dihapus pada 2 Desember 2026 sesuai [FR-10](#fr-10--ai-summary-dihapus). Penyimpanan dokumen/folder/kuota dan kalender/tugas/event dihapus pada tanggal yang sama sesuai [FR-04](#fr-04--penyimpanan-dokumen-dihapus) dan [FR-05](#fr-05--tugas-event-kalender-dan-pengingat-dihapus).

Google OAuth deployment, Google login Admin/unlink, Turnstile, email/push scheduler, version history, trash/recovery, document sharing, team workspace, billing, distributed queue, dan automatic retry/resume di luar scope aktif. Google login lokal mengikuti FR-03.

OCR dan template management telah dikeluarkan dari scope aktif. Historical migrations dan tabel legacy dipertahankan untuk kompatibilitas data. Production readiness, SLA produksi, serta kelulusan pengujian yang belum dijalankan tidak termasuk klaim baseline ini.
