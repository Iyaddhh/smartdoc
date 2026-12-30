# SmartDoc - Keamanan Aplikasi

Diperbarui: 9 November 2026. Dokumen ini menjadi acuan kontrol keamanan, batas kepercayaan, penanganan data sensitif, dan persyaratan deployment SmartDoc. Kebutuhan produk berada di [PRD](PRD.md), susunan modul di [ARCHITECTURE](ARCHITECTURE.md), dan pekerjaan yang belum selesai di [task.md](task.md). Dokumen ini bukan laporan penetration test atau pernyataan production-ready.

## Aset dan batas kepercayaan

Aset yang dilindungi meliputi isi dokumen, preview dan hasil pemrosesan, credentials, session tokens, serta metadata akun. Browser dan seluruh file upload dianggap input yang tidak dipercaya. Frontend guards membantu navigasi; keputusan akses tetap dilakukan backend.

| Batas akses | Ketentuan |
| --- | --- |
| Guest ke document tools | Akses publik dengan rate limits, validasi input, dan pembatasan resource; tanpa riwayat akun |
| User ke resource akun | Hanya hasil pemrosesan (Document/Job) dan tiket bantuan milik sendiri |
| Admin ke console | Pengelolaan akun dan metadata operasional yang diizinkan; tanpa content bypass |
| Backend ke filesystem dan engine | Path harus berada dalam storage yang diizinkan; input divalidasi sebelum diproses |
| Operator infrastruktur | Hak OS/database terpisah dari role Admin aplikasi; pembatasannya menjadi tanggung jawab deployment |

## Autentikasi dan sesi

- Password disimpan menggunakan bcrypt melalui `app/core/security.py`. Password dan raw token tidak boleh ditampilkan melalui API administrasi atau log aktivitas.
- Access JWT diverifikasi menggunakan algoritma yang ditentukan server. Backend memeriksa akun aktif, role terkini, token version, dan status sesi; claim role saja tidak menjadi dasar izin.
- Access JWT memakai HS256 dengan required claims `exp`, `iat`, `sub`, `ver`, `sid`, `iss`, `aud`, dan `token_use=access`; issuer `smartdoc`, audience `smartdoc-api`. Subject/session harus UUID valid, token_version integer nonnegatif. Cookie dan Bearer sama-sama memerlukan sesi database milik akun yang aktif, verified, belum dicabut, dan belum kedaluwarsa. JWT lama tanpa session binding ditolak; client internal tidak memperoleh bypass.
- Browser memakai HttpOnly access/refresh cookies. Refresh token disimpan sebagai hash, dirotasi secara atomik, dan memiliki absolute expiry. Penggunaan ulang token yang dicabut membatalkan sesi akun.
- Reset password mencabut seluruh sesi akun; scope logout dijelaskan di bawah. Link verifikasi/reset sekali pakai disimpan sebagai hash dan memiliki expiry.
- Logout seluruh perangkat memerlukan refresh token yang dikenal dan belum expired, termasuk row revoked akibat rotation. Cookie invalid/expired/tidak ada hanya menghasilkan browser cleanup dengan scope eksplisit; tidak mengklaim pencabutan akun. Seluruh jalur issuance/revocation mengambil account lock sebelum session/action-token lock. Replay refresh tetap mencabut seluruh sesi.
- Refresh token yang sudah expired ditolak sebelum pemeriksaan replay yang dapat mencabut sesi. Token historis yang sudah lewat absolute expiry tidak boleh membatalkan login baru. Production startup wajib menolak konfigurasi cookies non-Secure; pengujian browser HTTPS tetap menjadi release check tersendiri.
- Provisioning CLI `--update` mengikuti account lock dan mencabut seluruh sesi saat mengganti password/role. Refresh token lama tidak boleh memulihkan akses sesudah perubahan credentials oleh operator.
- Registrasi publik hanya membuat User. Admin dibuat melalui provisioning CLI eksplisit; field role dari registrasi tidak boleh memberi hak Admin.
- Raw authentication tokens tidak disimpan di localStorage. CSRF cookie dapat dibaca client untuk dikirim melalui header; cookie tersebut berbeda dari access/refresh token.

Implementasi utama: `app/core/security.py`, `app/core/auth_cookies.py`, `app/services/auth_sessions.py`, dan `app/api/auth.py` pada backend; `lib/session.ts` pada frontend.

## CSRF, cookies, dan origin

Pemulihan sesi saat signed CSRF browser masih memakai secret backend lama dilakukan dengan GET `/api/auth/csrf` sebelum mutation auth, termasuk login dan refresh. Token header diambil sesudah respons GET memperbarui cookie, tetap terikat refresh/pre-session binding dan origin. Kegagalan/cancellation bootstrap menghentikan pengiriman mutation; tidak melonggarkan validasi server atau mengulang POST auth. Tidak membersihkan seluruh cookies secara paksa, mereset password atau mengubah akun untuk memulihkan token CSRF.

- Password akun email/password hanya ditetapkan oleh pemegang token verifikasi atau reset (T-194). Registrasi tidak menerima password, sehingga pendaftar yang tidak menguasai inbox tidak dapat menanam credential pada akun orang lain.
- Selain throttle pasangan email/IP, login dibatasi 10 percobaan gagal per 15 menit untuk setiap email ternormalisasi, apa pun IP-nya (T-195), karena header IP klien dapat dipalsukan pemanggil langsung. Konsekuensi yang diterima: pihak yang mengetahui email dapat menahan login password akun itu sementara; reset password melalui email menghapus hitungan. Counter berada di memori satu proses dan hilang saat restart.

- Endpoint email publik (register, resend, forgot) melakukan pemeriksaan akun dan pengiriman sebagai background task sesudah respons generik, sehingga lama respons dan error SMTP tidak membocorkan keberadaan akun (T-196). Batas 3 per alamat dan jenis per 15 menit diterapkan sama untuk alamat terdaftar maupun tidak. Konsekuensi: pengguna tidak diberi tahu saat pengiriman gagal, dan batas ini tidak membatasi total email ke banyak alamat berbeda.

### Penguatan P2 login dan audit

Login password selalu menjalankan satu pemeriksaan bcrypt: hash akun bila tersedia atau hash dummy cost 12 untuk akun tidak dikenal/tanpa password dan input lebih dari 72 byte. Pesan credentials salah tetap generik. Kedua portal berbagi batas 15/menit yang sudah ada serta batas 5 percobaan/60 detik per pasangan email ternormalisasi dan IP transport. Counter dihitung sebelum bcrypt, termasuk percobaan bersamaan; 429 menyertakan Retry-After. Key memakai HMAC, tidak menyimpan email/IP mentah, maksimum 20.000 pasangan aktif dengan TTL; kapasitas penuh menolak percobaan baru sampai slot kedaluwarsa. Tidak mengubah status akun atau mengunci akun global sehingga IP penyerang tidak mengunci korban dari IP lain. Batas in-memory berlaku untuk satu backend runtime dan reset saat restart; distributed guessing/proxy deployment mengikuti T-062. MFA/step-up tetap T-121.

Audit terstruktur menggunakan kolom tambahan pada AdminAudit, bukan log request mentah. Login berhasil dan perubahan Admin berhasil harus commit bersama event; kegagalan audit membatalkan sesi/perubahan. Middleware mencatat login gagal dan respons error API Admin sesudah rollback transaksi request, dengan koneksi terpisah; bila penyimpanan event gagal, respons menjadi 503 tanpa memberikan akses. Aktor hanya berasal dari sesi yang sudah tervalidasi, target hanya UUID akun yang sudah ditemukan, alasan berupa kode allowlist. Correlation ID dihasilkan server dan dikembalikan sebagai X-Request-ID; header client tidak dipercaya. Retensi 90 hari dibersihkan saat startup dan perawatan per jam. Tidak ada API edit/hapus; ini bukan bukti immutable terhadap operator database. Deployment harus membatasi kredensial database, akses backup dan menyediakan salinan audit eksternal bila membutuhkan ketahanan terhadap perubahan oleh operator. Redaksi log operasional menyeluruh tetap T-059.

### Header browser P2

Halaman frontend mengirim CSP dengan frame-ancestors 'none', X-Frame-Options DENY, nosniff dan strict-origin-when-cross-origin. API memakai SAMEORIGIN/frame-ancestors 'self' agar preview dokumen melalui origin frontend tetap dapat dimuat; API backend langsung juga mengirim nosniff/referrer policy. CSP mengizinkan script same-origin dan inline yang diperlukan rendering statis Next.js, inline styles, font yang di-host sendiri, gambar/blob/data dan iframe preview same-origin/blob. unsafe-eval hanya development. Kebijakan ini membatasi framing/sumber resource, belum strict CSP berbasis nonce; nonce yang memaksa semua halaman dynamic rendering tidak ditambahkan pada scope VPS ini. HSTS max-age 31536000 hanya bila operator mengaktifkan SECURITY_HEADERS_HTTPS=true pada deployment HTTPS, tanpa includeSubDomains/preload otomatis. HTTP lokal tidak memakai HSTS/upgrade-insecure-requests. Pemeriksaan TLS, trusted proxy, Secure cookie dan origin production tetap release gate T-062/T-056 dan subtask T-128. PDF.js (T-214) dimuat dari origin sendiri, membaca hanya berkas yang dipilih pengguna di perangkatnya, dan tidak melonggarkan CSP.

Google lokal memakai POST start dengan CSRF/origin checks; callback GET memakai state acak, cookie HttpOnly SameSite=Lax, dan record attempt sekali pakai lima menit yang consumed atomik sebelum token exchange. Database menyimpan hash state/binding, intent, serta binding akun/sesi/version untuk linking; kolom legacy accept_terms/remember_me dipertahankan false pada attempt baru tanpa mengklaim persetujuan pengguna; PKCE S256 verifier dan nonce diturunkan melalui HMAC dengan secret backend, state, dan browser binding sehingga tidak disimpan mentah. Satu attempt browser terbaru berlaku; attempts kedaluwarsa dibersihkan saat start. Tidak menyimpan Google access/refresh/ID tokens. Endpoints Google tetap, timeout dibatasi, RS256/JWKS/issuer/audience/expiry/iat/nonce/sub/email_verified divalidasi; respons provider mentah tidak diteruskan ke browser/log.

Settings menyembunyikan database URL dan Google/JWT secrets dari repr; pesan validation error tidak menyertakan input konfigurasi. Credentials tetap hanya pada environment backend dan tidak dikirim ke capability endpoint atau frontend bundle.

Identitas Google unique berdasarkan `sub`. Tidak ada auto-link berdasarkan email: linking eksplisit hanya untuk User verified/active pada sesi yang memulai flow, email sama, session belum revoked/expired dan token version tetap. Callback menerapkan account-before-session locks seperti auth lainnya. Password nullable hanya saat akun Google belum menyelesaikan pembuatan password SmartDoc. Onboarding wajib menyimpan bcrypt hash dan konfirmasi cocok melalui PATCH profile yang authenticated/CSRF-checked, di bawah account-before-session locks dengan validasi ulang session/version/status. Sesi lama dicabut dan browser aktif dirotasi atomik tanpa memperpanjang absolute expiry. Field password tidak boleh menimpa credential yang sudah ada; perubahan password berikutnya memakai reset email yang mencabut sesi. Start tidak menerima arbitrary callback/return URL atau role; callback redirect hanya menuju route lokal tetap dan kode error allowlist. Logging Next mengabaikan callback query; backend menghapus query dari scope logging setelah membaca parameter. Deployment/production Google belum diaktifkan pada milestone lokal.

Cookie mutations memerlukan signed CSRF token yang terikat pada sesi. Login dan registrasi memakai pre-session binding. Backend membandingkan header dan cookie dengan signature yang diharapkan, serta memeriksa Origin bila tersedia terhadap origin yang diizinkan.

Default development memakai `SameSite=lax` dan `AUTH_COOKIE_SECURE=false` agar HTTP lokal dapat digunakan. Deployment HTTPS harus mengaktifkan `AUTH_COOKIE_SECURE=true` dan membatasi CORS pada origin frontend yang benar. Konfigurasi menolak `SameSite=none` tanpa Secure. Cookie domain kosong secara default; perubahan domain perlu mempertimbangkan cakupan akses subdomain.

API menggunakan `Cache-Control: no-store`. CORS dan navigation guards tidak menggantikan autentikasi, CSRF, atau ownership checks.

## Otorisasi dan privacy

Folder, penyimpanan dokumen permanen, kuota dan agenda dihapus pada 2 Desember 2026 ([FR-04](PRD.md#fr-04--penyimpanan-dokumen-dihapus), [FR-05](PRD.md#fr-05--tugas-event-kalender-dan-pengingat-dihapus)); seluruh hasil privat bersifat sementara dengan TTL. Account-before-document locks menyerialisasi rename/delete; validasi proses aktif dilakukan sebelum penghapusan fisik. Path storage tetap dibatasi helper remove_files, isi dokumen tidak dicetak atau disalin ke audit.

Pengecualian penutupan administratif bantuan: hanya Admin dapat menutup paksa tiket aktif, dan menghapus permanen tiket Done/force_closed setelah konfirmasi UI. Backend tetap memeriksa role/state/expected_version/CSRF, mengunci owner sebelum tiket dan menghapus seluruh dependent rows secara atomik; User tidak dapat menjalankan kedua tindakan melalui payload/route buatan. force_closed tidak menyatakan persetujuan customer dan tidak dapat dibuka kembali. Tidak ada soft delete; data tiket yang dihapus tidak disalin ke log/audit umum, akun/dokumen/agenda tetap dipertahankan. Kebijakan backup/retensi produksi di luar penghapusan database aplikasi tetap menjadi release gate.

Transisi bantuan ditegakkan server menurut FR-09: Admin mulai kerja/mengajukan review dan memiliki tindakan administratif yang dijelaskan di atas; hanya customer owner menyetujui Done, meminta perbaikan atau membuka kembali. Target status tidak memberi hak lintas akun/role; request buatan dan transisi di luar urutan ditolak sebelum write. Reply tidak mengubah status. Approval/rejection bersamaan memakai ticket lock dan expected_version sehingga hanya satu keputusan dari snapshot yang sama dapat berhasil. Riwayat lama tetap menunjukkan aktor/tindakan historis yang sebenarnya, tanpa menganggap Done lama merupakan approval customer.

Pusat bantuan memberi Admin akses terbatas pada teks tiket yang sengaja dikirim User, termasuk metadata pengirim; ini bukan content bypass dokumen. Semua route User, termasuk counters dan read receipts, dibatasi owner dari sesi; cross-owner memakai 404 dan Admin tidak dapat menyamar menjadi User melalui payload. Hanya akun aktif/verified dengan role yang tepat. Body/HTML diperlakukan sebagai teks, field ekstra ditolak, balasan/status/tiket/riwayat atomik, CSRF cookie wajib dan GET tidak menandai baca. Account-before-ticket locks menjaga batas aktif/reopen serta race; nonce terikat owner/author mencegah duplikasi dan expected_version mencegah stale status. Maksimum aktif/pesan/panjang serta rate limits ada pada FR-09. Exception fitur tidak mencetak body, SQL parameters, email, token atau isi percakapan; event umum cukup metadata. Retensi belum menghapus tiket otomatis; policy retensi produksi menjadi release gate. Tidak menambah akses file, lampiran, email eksternal, anonymous support, assignment atau penghapusan pesan individual; penghapusan seluruh tiket mengikuti aturan administratif di atas.

Halaman error frontend tidak menerima raw exception atau target redirect dari query pengguna. Role mismatch menampilkan 403 tanpa merender private children; data/API tetap diperiksa backend. 401 tetap mengikuti session refresh dan login, sedangkan gangguan koneksi mempertahankan cookies/profile untuk retry. Shared global fallback dapat dirender tanpa auth context dan tidak mencatat atau menampilkan token/path/stack trace. Retry tidak mengulang mutation atau job pemrosesan.

`app/services/document_policy.py` memusatkan pemeriksaan kepemilikan untuk list, detail, preview, download, mutation, dan status job. Tools privat hanya menerima upload; tidak ada input dokumen tersimpan. Batch delete memvalidasi seluruh owner sebelum penghapusan; batch download hanya menyertakan hasil milik sendiri yang tersedia.

Respons Admin memakai allowlist metadata. Isi dokumen, preview, download, password hashes, session tokens, raw engine errors, dan filesystem paths tidak menjadi data console. Session revocation dan status akun diperiksa sebelum akses resource privat.

## Upload dan pemrosesan dokumen

Tahap 2 mensyaratkan error job publik berupa kode allowlist dan pesan Indonesia tetap; exception/path/token tidak dikirim kembali, termasuk dari jobs.error historis. Retry status merupakan read pada job yang sama. Cleanup kegagalan hanya menyasar path baru milik operasi di storage root setelah worker berhenti, termasuk direktori parsial; sumber saved tidak menjadi target. Pengamanan log operasional menyeluruh tetap mengikuti T-059 dan tidak dianggap selesai oleh sanitasi respons job.

Ancaman yang perlu dibatasi mencakup file malformed, path traversal, decompression bomb, konsumsi CPU/memory/disk berlebihan, dan kebocoran hasil lintas akun.

- Backend memvalidasi format/signature, ukuran, dimensi gambar, halaman PDF, dan struktur Office archive. Validasi browser hanya memberi feedback awal.
- PPTX memiliki batas upload 100 MB, request 102 MB, 20.000 komponen internal, total dekompresi 512 MB, dan maksimum 200 MB per komponen. Batas rasio kompresi juga diterapkan. Komponen duplikat ditolak; batas komponen bukan batas jumlah slide.
- Path filesystem diperiksa setelah resolution terhadap storage root. Nama file atau ID dari client tidak menjadi izin untuk membaca path sembarang.
- Rate limits, admission limits, execution slots, free-disk checks, serta timeout/cancellation membatasi pekerjaan. Engine CPU dijalankan pada disposable processes dan dihentikan sebelum cleanup.
- Process isolation untuk lifecycle tidak sama dengan OS sandbox terhadap dokumen berbahaya. Dokumentasi ini tidak mengklaim antivirus scanning atau isolasi engine dengan hak OS terpisah telah tersedia.
- Preservasi PPTX memeriksa struktur dan hash komponen. Mode `balanced` dapat mengubah warna/detail gambar; pemeriksaan integritas tidak menyatakan file bebas malware.
- Staging PPTX memakai chunk/spooling terbatas; optimasi gambar mempunyai budget pixel/encoded bytes dan melewati gambar besar tanpa menghapusnya. CRC sumber diperiksa sebelum fallback; output sementara hanya dipublikasikan setelah validasi archive dan integritas. Error/cancellation/commit failure membersihkan berkas baru milik operasi; ownership tetap dipertahankan.

Implementasi utama: `app/core/validators.py`, `app/core/storage.py`, `app/core/workers.py`, `app/services/job_admission.py`, dan `app/services/compressor/office.py`. Nilai konfigurasi operasional tersedia di [README](README.md#konfigurasi-pemrosesan).

## Penyimpanan, retensi, dan log

Atur halaman dan Nomor halaman Guest mengikuti lifecycle sementara yang sama dengan tools publik lainnya. Server memvalidasi seluruh halaman tetap ada tepat sekali, batas payload pengaturan dan sudut/nomor awal/posisi; client tidak dapat memilih filesystem path atau meminta format lain. Input PDF terenkripsi, rusak, terlalu besar atau melebihi batas halaman tetap ditolak validator bersama. Tidak ada endpoint save/history, storage akun, atau log isi dokumen/pengaturan sensitif baru. Info privasi tidak boleh menjanjikan penghapusan salinan pada perangkat pengguna.

Perawatan artefak development hanya boleh menghapus cache build dan profil browser pengujian yang dikenali di dalam workspace, setelah memeriksa absolute path serta symlink/reparse points dan memastikan proses test berhenti. Source, scripts verifikasi, screenshots/bukti terbaru, `.env`, database, storage dokumen dan profil browser pengguna tidak menjadi target. Perintah default melaporkan target; penghapusan memerlukan opsi Apply eksplisit. Kuota container deployment ditentukan melalui profil VPS terpisah dan tidak diterapkan pada layanan pengguna yang sedang berjalan.

Seluruh tools Guest hanya memakai direktori sementara per request untuk input, berkas antara, preview dan output; tidak menyimpan salinan permanen atau record Document/Job/riwayat akun, termasuk bagi pengunjung yang sedang login. Berkas server dibersihkan setelah respons selesai dikirim atau saat gagal/putus koneksi. File belum dapat dihapus selama masih dibaca engine atau dikirim; crash leftovers ditangani pada startup, sehingga tidak menjanjikan penghapusan seketika ketika proses/server mati. Blob hasil di browser tersedia hingga reset/navigasi; unduhan pada perangkat pengguna berada di luar lifecycle server. Aturan Guest terpisah dari hasil privat yang memiliki TTL dan kuota Riwayat per akun. Batas ukuran Guest lebih kecil daripada User untuk membatasi beban dari pengunjung anonim ([FR-12](PRD.md#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp)). Output yang belum selesai tidak boleh diunduh. Penghapusan file privat mempertahankan activity history yang diizinkan.

Document activity dan Admin audit hanya menyimpan metadata yang diperlukan. Log aktivitas bukan external tamper-proof compliance log dan belum mencakup seluruh read/download, denied requests, atau kegagalan infrastruktur. Penghapusan filesystem dan database commit merupakan operasi fisik terpisah.

Secrets, termasuk `SMTP_PASSWORD`, berada di environment backend, tidak dalam Git, frontend public environment, contoh output, atau log. Local email inbox memuat link sensitif, hanya digunakan pada development melalui loopback, dan direktori `.local-mail` diabaikan Git. Tidak ada klaim encryption at rest untuk seluruh storage; proteksi disk/database/backup perlu ditetapkan pada deployment.

Runtime directories `storage/work`, `storage/results`, padanannya pada backend native, serta `storage/manual-compression` diabaikan Git. Dokumen pribadi, hasil manual, dan partial output tetap berada lokal dan tidak menjadi source project saat commit/push.

## Persyaratan deployment dan pemeriksaan keamanan

Atur halaman PDF dan Nomor Halaman privat mengikuti kontrol tools akun: upload PDF, CSRF dan batas admission/resource yang sama; hasil baru hanya dapat dibaca pemilik. Permutation/rotasi dan pengaturan nomor divalidasi server sebelum job dibuat. Engine bersama Guest tidak menyamakan retensi: endpoint Guest tetap tanpa riwayat, endpoint privat memakai metadata/TTL riwayat akun.

### Batas implementasi yang ditemukan dari kode

| Area | Kondisi aktual dan tindak lanjut |
| --- | --- |
| Error job | `fail_job` menyimpan kode allowlist dan status job owner mengirim kode/pesan publik aman, termasuk untuk error historis. Console Admin dan activity tetap memakai metadata aman. Bukti tahap 2 pada T-104. |
| Log operasional | Loguru file handler memakai `backtrace=True` dan `diagnose=True`; sejumlah engine mencatat path/error internal. Exception handler HTTP kini memakai pesan generik, termasuk development. Redaksi secrets dan isi lokal belum boleh dianggap terjamin. |
| Email | Local transport dibatasi development. Sejak T-191 SMTP mendukung `SMTP_SECURITY` `starttls`/`ssl` dengan verifikasi sertifikat default serta login `SMTP_USERNAME`/`SMTP_PASSWORD`. Startup menolak kredensial tanpa enkripsi, username/password yang tidak berpasangan, dan `MAIL_TRANSPORT=smtp` tanpa enkripsi di production. Production memakai Brevo (`smtp-relay.brevo.com:587`, STARTTLS) dengan domain pengirim `iyaddhh.tech` yang terautentikasi DKIM/DMARC; SMTP key hanya berada di `.env` VM. Sejak T-196 email dikirim sesudah respons; kegagalan hanya dicatat sebagai jenis error, tanpa alamat, tautan, kredensial atau server. |
| Backend deployment | Dockerfile menjalankan backend sebagai non-root, tetapi engine berbagi hak OS/container yang sama. Bind mount storage/log harus memiliki permission yang sesuai. |
| Proxy dan rate limit | Sejak T-190, IP klien untuk rate limit dan throttle login ditentukan satu helper. Header forwarding hanya dibaca bila `TRUST_PROXY=true` dan koneksi langsung berasal dari `TRUSTED_PROXY_CIDRS` (default loopback dan jaringan Docker privat). Pada request seperti itu, `X-Vercel-Forwarded-For` dipakai bila valid, lalu entri terakhir `X-Forwarded-For` yang ditulis Caddy; selain itu alamat koneksi. Keputusan pengguna 9 Desember 2026: header Vercel tidak ditandatangani, sehingga pemanggil langsung `api.smartdoc` dapat memalsukannya untuk menghindari rate limit per IP; admission job, execution slot dan batas ukuran tetap membatasi beban. SlowAPI masih memakai storage memori satu proses. |
| Runtime dependency | Backend/inbox native aktif memakai `.venv-secure` yang sesuai manifest runtime/dev/bootstrap. Verifikasi versi dan advisory scan dijalankan pada environment tersebut; environment lama dipertahankan sebagai cadangan dan tidak dipakai layanan aktif. Bukti T-119/T-125 tidak menggantikan audit OS/interpreter/native executable atau clean Docker release check T-056. |
| Perubahan akun Admin | PATCH membawa snapshot expected yang diperiksa di bawah account lock. Stale form ditolak 409 tanpa perubahan akun/sesi atau audit keberhasilan; P2 menambah event kegagalan terpisah. UI meminta reload/review dan mempertahankan draft. Bukti race/rollback pada T-120/T-125/T-127. |
| Penguatan login Admin | Dummy bcrypt dan throttle pasangan akun/IP tersedia pada T-122. Admin tetap memakai password dan kebijakan sesi standar; MFA, idle timeout khusus Admin, atau step-up tetap T-121. Proxy deployment mengikuti T-062. |
| Cakupan audit keamanan | AdminAudit kini menyimpan event login password, kegagalan API Admin dan aksi akun/sesi dengan snapshot keberhasilan, correlation ID serta filter. Retensi 90 hari, tanpa API edit/hapus; bukan immutable terhadap operator database. Bukti T-123/T-127, redaksi operasional tetap T-059. |
| Header browser | Halaman lokal/production build mengirim CSP/frame-ancestors, X-Frame-Options, nosniff dan referrer policy. API memakai SAMEORIGIN untuk preview. Browser framing/PDF/Google sintetis lulus T-127; HTTPS/HSTS/proxy production belum diperiksa dan tetap T-128/T-062. |
| Staging dan cleanup | Tahap 2 menutup staging splitter/watermark serta hasil/intermediate parsial; compressor mempertahankan perbaikan T-078. Profil LibreOffice pendek di OS temporary memakai hash output server dan validasi root/symlink. Cancellation diuji pada lima callers; pengujian hard crash/filesystem/load lintas environment tetap mengikuti T-055. |
| Timeout pipeline Guest | Timeout engine tidak menjadi deadline global seluruh pipeline. Beberapa konversi berurutan dapat melebihi proxy timeout; T-065 menetapkan deadline serta cancellation/cleanup yang konsisten. |

Tabel merangkum inspeksi source dan kontrol yang masih terbuka. Reproduksi terarah serta hasil advisory scan audit Admin 9 November 2026 dicatat pada T-118 dan tindak lanjut di [task.md](task.md); hasil tersebut bukan penetration test production. Requirement melarang kebocoran informasi tetap menjadi target, meskipun implementasi belum memenuhi seluruhnya.

Sebelum rilis, operator perlu menyediakan HTTPS, Secure cookies, secret unik yang kuat, origin allowlist, pembatasan akses database/storage, dan prosedur backup/restore. Validator production menolak JWT secret default atau terlalu pendek; pemeriksaan tersebut tidak menggantikan pengelolaan secret dan rotasi saat terjadi kebocoran.

Dependency checks, browser session/CSRF checks, akses lintas akun, file malformed, resource exhaustion, Linux process cleanup, dan konfigurasi production harus diverifikasi pada environment rilis. Status pekerjaan tersebut mengikuti milestone 8 pada [task.md](task.md). Milestone auth telah diverifikasi dalam full backend suite 248 cases pada PostgreSQL sementara, termasuk policy sesi/ownership, JWT claims, replay, dan race lifecycle. Hasil terbaru tahap 2 mencatat 369 backend tests pada database/storage disposable, 46 frontend tests serta browser pemulihan/API sintetis; bukti dan keterbatasan mengikuti task terkait. Login Google interaktif dan deployment belum diverifikasi. HTTPS scheme/flags diuji dengan ASGITransport, bukan browser/TLS production. Hasil tersebut tidak menggantikan security scan atau penetration test.

## AI Summary (dihapus)

Fitur AI Summary dan integrasi Google Gemini dihapus pada 2 Desember 2026 sesuai [FR-10](PRD.md#fr-10--ai-summary-dihapus). Tidak ada batas kepercayaan backend → provider AI; isi dokumen tidak dikirim ke layanan AI pihak ketiga. API key Gemini yang pernah dibuat untuk pengujian sebaiknya dicabut pada konsol provider dan dihapus dari environment lokal; jangan menyalinnya ke chat atau Git.

## Penanganan temuan keamanan

Saat ditemukan masalah, catat komponen terdampak, prasyarat, dampak, serta langkah reproduksi dengan data sintetis. Hindari mencantumkan dokumen pengguna, credentials, atau token aktif. Buat task perbaikan dengan kriteria verifikasi yang jelas.

Jika terjadi kebocoran credentials atau sesi, cabut akses yang terdampak dan lakukan rotasi secret sesuai cakupan insiden. Simpan bukti yang sudah disanitasi, perbaiki penyebab, lalu verifikasi akses dan integritas data sebelum memulihkan layanan. Kontak pelaporan dan penanggung jawab insiden belum ditetapkan dalam proyek ini.


Proses berantai (FR-11) hanya menerima `source_result_id` milik akun yang sedang login, sesudah account lock, dengan hasil yang masih tersedia; Admin tidak memiliki bypass dan Guest tidak dapat memakai sumber akun. Preset watermark disimpan per akun tanpa kata sandi PDF; schema menolak field tambahan sehingga password atau isi dokumen tidak dapat ikut tersimpan.

Hard delete riwayat dokumen tersedia hanya untuk owner dengan CSRF, tanpa bypass Admin. Semua ID batch divalidasi sebelum unlink dan resource yang diproses ditolak. Audit/job yang langsung terkait dokumen ikut dihapus sesuai permintaan hard delete; tidak menyalin isi/nama file ke log baru. Data pengguna lain tetap dipertahankan.


Agregat analitik adalah pengecualian statistik anonim untuk tools Guest: hanya tanggal UTC/metric/tool/channel/count, tanpa ID atau payload/konten/identitas/path. Tidak membentuk riwayat dokumen/akun Guest. Hard delete tidak menghapus ringkasan anonim; retensi konten dan metadata pribadi tetap mengikuti endpoint. Hanya Admin membaca analitik; parameter periode/channel allowlist dan response tidak membocorkan detail pengguna.
