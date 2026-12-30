# SmartDoc — Arsitektur

Diperbarui: 9 November 2026, termasuk penguatan P2 Admin. Suite backend lengkap terbaru mencatat 392 tests lulus pada database/storage disposable PostgreSQL 16; satu test tambahan migrasi legacy diperiksa terpisah setelah suite tersebut. Frontend 50 tests, typecheck, lint tanpa error, dan production build lulus. Ada 33 page routes frontend, ditambah framework not-found dan error boundaries. Migration 013 sudah diterapkan pada database lokal saat cutover P2. Bukti dan batas pemeriksaan di [task.md](task.md); kebutuhan produk di [PRD](PRD.md), dan panduan development di [README](README.md).

## Gambaran sistem

SmartDoc merupakan monorepo dengan frontend Next.js App Router dan backend FastAPI. Browser memakai origin frontend; rewrite `/api/*` meneruskan request ke backend. PostgreSQL menyimpan metadata, sedangkan filesystem menyimpan berkas. Engine dokumen berjalan pada host backend, bukan layanan eksternal. Tidak ada Redis, Celery, object storage, WebSocket, atau distributed queue pada implementasi aktif.

```mermaid
flowchart LR
  B[Browser] --> N[Next.js dan React]
  N -->|rewrite /api/*| F[FastAPI]
  F --> P[(PostgreSQL)]
  F --> S[(Filesystem storage)]
  F --> W[BackgroundTasks dan engine processes]
  W --> S
  W --> E[LibreOffice, PyMuPDF, pypdf, Pillow]
  F --> M[Local outbox atau SMTP]
```

Versi yang dideklarasikan repository: Next.js 16.5.3, React 19.3.1, CSS biasa dengan token, TypeScript 5; FastAPI 0.162.0, SQLAlchemy 2.1.6, asyncpg 0.32.0, dan Alembic 1.20.1. Docker memakai Node 24, Python 3.11, serta PostgreSQL 16. Ini merupakan versi manifest; hasil pemeriksaan environment native `.venv-secure` dan advisory scan mengikuti T-119/T-125 pada [task.md](task.md), bukan jaminan keamanan dari nomor versi saja.

## Database dan relasi

`app/db/base.py` membuat SQLAlchemy AsyncEngine dengan pool size 10, max overflow 20, pre-ping, dan recycle 1.800 detik. AsyncSession menggunakan `expire_on_commit=False`; commit dilakukan service/handler secara eksplisit. Dependency melakukan rollback saat exception. Berkas tidak disimpan sebagai BLOB database.

| Tabel aktif | Data penting | Relasi dan aturan |
| --- | --- | --- |
| `users` | UUID, username/email unik, bcrypt hash nullable, Google sub unique nullable, role, status, token_version, verifikasi, profil/timezone | CHECK role `user`/`admin` |
| `auth_sessions` | token_hash unik, expiry, revoked_at, remember_me | FK user dengan CASCADE; refresh rotation membuat row baru |
| `auth_action_tokens` | purpose, token_hash unik, expiry, used_at | FK user dengan CASCADE; token verifikasi/reset sekali pakai |
| `google_oauth_attempts` | Hash state/browser binding, intent, consent/Remember me, binding akun/sesi/version, expiry dan used_at | State unique, expiry index, FK users/auth_sessions; tanpa provider tokens |
| `documents` | owner, feature, nama, input/output paths dan ukuran, status, source_paths JSONB, expires_at, storage_notice | Owner nullable untuk kompatibilitas legacy; FK user CASCADE; hasil selalu sementara (TTL) |
| `jobs` | document_id, feature, status, progress, error, timestamps | FK dokumen CASCADE; kepemilikan diturunkan dari Document, bukan kolom user_id |
| `admin_audit` | actor_id, target_id, action, timestamp | FK ke users; pesan action diproyeksikan menjadi metadata allowlist pada API |
| `document_audit` | owner_id, actor_id nullable, document_id, action, outcome, code, timestamp | FK ke users/documents; index gabungan owner/document/time; tanpa CASCADE eksplisit |

```mermaid
erDiagram
  users ||--o{ google_oauth_attempts : memulai
  auth_sessions ||--o{ google_oauth_attempts : mengikat
  users ||--o{ auth_sessions : memiliki
  users ||--o{ auth_action_tokens : memiliki
  users o|--o{ documents : memiliki
  documents ||--o{ jobs : diproses
  documents ||--o{ document_audit : aktivitas
  users ||--o{ document_audit : owner
  users ||--o{ admin_audit : actor_dan_target
```

Penghapusan berkas (kedaluwarsa) mempertahankan row Document, sehingga history/audit tetap tersedia. Constraint audit juga berarti CASCADE pada resource lain tidak menjamin account deletion akan berhasil; endpoint penghapusan akun memang belum tersedia.

Zona waktu seluruh akun tetap Asia/Jakarta. Migration 019_fixed_timezone menormalkan users.timezone dan menambah CHECK hanya Asia/Jakarta; tidak mengubah bucket analitik UTC. Downgrade melepas constraint tanpa mengembalikan preferensi lama. Timestamp umum dokumen/job/auth memakai UTC naive. Serialisasi belum seragam: beberapa endpoint menambah `Z`, sedangkan timestamp job masih tanpa offset. Perbaikan konsistensi dicatat dalam task.

### Kolom model aktif

Daftar berikut mencakup seluruh kolom ORM aktif. PK dan nullability dibaca dari SQLAlchemy metadata source tanpa koneksi database. Daftar ini tidak menyatakan schema live sama dengan ORM; kolom legacy dan server defaults harus dilihat bersama migration history. Default aplikasi seperti status tidak otomatis berarti seluruhnya mempunyai CHECK constraint database.

| Tabel | Kolom, tipe, dan nullability |
| --- | --- |
| `users` | `id: UUID PK NOT NULL`; `username: VARCHAR(100) NOT NULL`; `email: VARCHAR(255) NOT NULL`; `hashed_password: VARCHAR(255) NULL`; `google_sub: VARCHAR(255) NULL`; `role: VARCHAR(20) NOT NULL`; `is_active: BOOLEAN NOT NULL`; `token_version: INTEGER NOT NULL`; `email_verified: BOOLEAN NOT NULL`; `display_name: VARCHAR(100) NOT NULL`; `timezone: VARCHAR(60) NOT NULL`; `onboarding_complete: BOOLEAN NOT NULL`; `created_at: DATETIME NOT NULL` |
| `admin_audit` | `id: UUID PK NOT NULL`; `actor_id: UUID NULL`; `target_id: UUID NULL`; `action: VARCHAR(200) NOT NULL`; `created_at: DATETIME NOT NULL`; `outcome: VARCHAR(10) NOT NULL`; `code: VARCHAR(30) NULL`; `request_id: UUID NULL`; `before_state: JSONB NULL`; `after_state: JSONB NULL` |
| `auth_action_tokens` | `id: UUID PK NOT NULL`; `user_id: UUID NOT NULL`; `purpose: VARCHAR(20) NOT NULL`; `token_hash: VARCHAR(64) NOT NULL`; `expires_at: DATETIME NOT NULL`; `used_at: DATETIME NULL` |
| `auth_sessions` | `id: UUID PK NOT NULL`; `user_id: UUID NOT NULL`; `token_hash: VARCHAR(64) NOT NULL`; `expires_at: DATETIME NOT NULL`; `revoked_at: DATETIME NULL`; `remember_me: BOOLEAN NOT NULL` |
| `documents` | `id: UUID PK NOT NULL`; `user_id: UUID NULL`; `feature: VARCHAR(50) NOT NULL`; `custom_name: VARCHAR(255) NULL`; `original_file: VARCHAR(500) NOT NULL`; `output_file: VARCHAR(500) NULL`; `original_size: BIGINT NOT NULL`; `output_size: BIGINT NULL`; `status: VARCHAR(50) NOT NULL`; `source_paths: JSONB NOT NULL`; `expires_at: DATETIME NULL`; `storage_notice: VARCHAR(30) NULL`; `created_at: DATETIME NOT NULL` |
| `document_audit` | `id: UUID PK NOT NULL`; `owner_id: UUID NOT NULL`; `actor_id: UUID NULL`; `document_id: UUID NOT NULL`; `action: VARCHAR(30) NOT NULL`; `outcome: VARCHAR(10) NOT NULL`; `code: VARCHAR(30) NULL`; `created_at: DATETIME NOT NULL` |
| `jobs` | `id: UUID PK NOT NULL`; `document_id: UUID NOT NULL`; `feature: VARCHAR(50) NOT NULL`; `status: VARCHAR(50) NOT NULL`; `progress: INTEGER NOT NULL`; `error: TEXT NULL`; `started_at: DATETIME NULL`; `finished_at: DATETIME NULL`; `created_at: DATETIME NOT NULL` |
| `google_oauth_attempts` | `id: UUID PK NOT NULL`; `state_hash: VARCHAR(64) NOT NULL`; `binding_hash: VARCHAR(64) NOT NULL`; `intent: VARCHAR(10) NOT NULL`; `accept_terms: BOOLEAN NOT NULL`; `remember_me: BOOLEAN NOT NULL`; `user_id: UUID NULL`; `session_id: UUID NULL`; `token_version: INTEGER NULL`; `expires_at: DATETIME NOT NULL`; `used_at: DATETIME NULL` |

### Riwayat schema

| Migration | Perubahan |
| --- | --- |
| 001 | Schema awal templates, documents, jobs, termasuk field OCR/template legacy |
| 002–003 | Users, document owner, dan role akun |
| 004–005 | Constraint role dan token_version untuk revocation |
| 006 | Cookie sessions, action tokens, verifikasi, dan profil; akun lama ditandai verified |
| 007 | Folder, agenda task/event, dan relasi folder dokumen |
| 008–009 | Admin audit, kategori agenda, unique index dan assignment kategori |
| 010 | Pemisahan saved storage/history; completed records lama ditandai saved untuk rekonsiliasi |
| 011 | Document activity tanpa backfill aktivitas fiktif |
| 012 | Google sub unique, password nullable dan metadata OAuth attempts lokal |
| 013 | Security audit terstruktur, aktor/target anonim nullable, snapshot dan indeks filter; downgrade otomatis ditolak agar tidak menghapus event anonim/kolom historis tanpa keputusan ekspor/rollback operator |
| 022 | Penghapusan kalender dan penyimpanan dokumen: drop `workspace_items`, `agenda_categories`, `folders`, kolom `documents.folder_id/is_saved/save_requested/stored_size_bytes` dan `users.storage_quota_mb`; dokumen tersimpan diberi TTL lewat sebelum kolom dihapus |

Head repository adalah `022_remove_storage_calendar`; migration 014–021 dijelaskan pada bagian fitur masing-masing. Tabel `templates` dan kolom seperti `template_id`, `output_docx`, `output_pdf`, `extracted_fields`, serta `confidence_score` masih dibuat oleh migration awal, tetapi tidak dipetakan model Document aktif. `alembic_version` menyimpan revision database. Migrations lama tidak boleh ditulis ulang atau data legacy dihapus otomatis.

## Frontend

`components/ui/SortableList.tsx` menangani draft urutan berkas (daftar) dan halaman (grid) melalui pointer capture dan keyboard; `components/tools/FileOrder.tsx` memakainya untuk `File[]`. Callback hanya menerapkan susunan saat drop/konfirmasi, sehingga hover tidak memicu preview/upload ulang. Identitas `File` dan byte sumber dipertahankan. Perubahan source/disabled membatalkan draft tanpa menimpa input baru.

`lib/file-pages.ts` membuat gambar halaman PDF/gambar di browser memakai PDF.js (`pdfjs-dist`, dimuat saat diperlukan, worker dari origin sendiri), satu berkas dalam satu waktu; `FileThumb` memakainya pada daftar Gabung dan Konversi gambar (T-214).

`useToolProcess` memiliki job ID, document ID, hasil terminal, submitting/error dan pemulihan untuk akun; komponen alat hanya menyimpan pilihan. `hooks/usePreview.ts` memuat pratinjau sumber dan hasil, mengabaikan respons pilihan lama, dan mencoba lagi sampai empat kali saat slot pratinjau sedang dipakai (429). Tidak ada cache global lintas sesi/sumber.

Preview backend memakai renderer thumbnail bersama yang mengembalikan data URL dari worker. Handler async memanggil `async_convert_office_to_pdf` langsung; wrapper sinkron tetap tersedia bagi engine sinkron. Merger info menambahkan thumbnail setelah konversi Office yang sama. Ownership, batas input dan cleanup tetap berlaku.

### Implementasi halaman error

`app/not-found.tsx` menangani URL/resource not-found; `app/error.tsx` menangani render error child segments dan `app/global-error.tsx` menangani root layout dengan html/body serta styling mandiri. Error boundaries memakai API `retry` sesuai panduan Next.js lokal, dengan fallback `reset` jika tersedia. Shared ErrorScreen tidak bergantung pada AuthProvider atau application shell.

AuthContext membedakan 401 (refresh/login), 403 (access denied), 500 (server failure), serta jaringan/503/gateway unavailable (503 UI). AuthGate merender halaman error sebelum memasang private children, mempertahankan URL dan profil saat gangguan layanan, dan memakai retryAuth untuk membaca ulang sesi. Role mismatch yang sebelumnya redirect menjadi halaman 403 dengan tautan ke home sesuai role; backend authorization tetap acuan.

Onboarding juga menghormati error pemeriksaan sesi; gangguan layanan tidak mengarahkan pengguna ke login seolah session invalid. Metadata static 404/403/503 dan sinkronisasi judul fallback menjaga judul tab sesuai error ketika metadata route selesai streaming. Global fallback mempunyai judul dan styling sendiri.

`/akses-ditolak` dan `/layanan-tidak-tersedia` menyediakan halaman bantuan publik; 503 route memeriksa GET `/api/auth/csrf` saat retry, lalu kembali ke beranda hanya ketika layanan merespons sukses. Tidak ada global redirect untuk error form/aksi atau automatic mutation retry. UI 403/503 dari client guard tidak mengubah HTTP status initial shell; API mempertahankan status aslinya. Fitur Next forbidden/authInterrupts yang experimental tidak diperlukan pada tahap ini.

`components/errors/ServiceUnavailable.tsx` menangani probe layanan dan retryAuth sebelum navigasi; wrapper page menyediakan metadata static. `ErrorScreen.tsx` menggunakan CSS module dengan token fallbacks sehingga root global error tetap terbaca tanpa stylesheet layout. Critical fallback memakai document links agar navigasi pemulihan tidak memerlukan router/auth context. Judul client fallback disinkronkan selama error tampil, termasuk ketika metadata streaming selesai sesudah mount.

### Kontrak success feedback

`apiFetch` mempertahankan HTTP status sebagai `httpStatus` pada client envelope. JSON 2xx harus mempunyai boolean `success`; malformed payload gagal tertutup. HTTP 204 menjadi sukses tanpa data. Helper bersama membedakan completed mutation (200/201/204) dari accepted (202), serta memastikan job `done` mempunyai output positif dan download tersedia. Pembacaan/polling sukses tidak otomatis menampilkan toast. Storage fields job mengikuti payload backend.

`Toast` mempertahankan API `showToast(type, message, title?, duration?)`, dengan maksimum tiga pesan nonmodal dan dismiss per pesan. Status form dan panel hasil tetap berada di halaman. Reset password memakai konfirmasi pada route yang sama; verifikasi/profil memberi feedback sesudah validasi respons, login tetap redirect. Guest hanya menerima hasil binary tidak kosong; respons JSON/HTML dan 202 tidak dianggap berkas selesai. Download feedback hanya menyatakan browser mulai mengunduh. Perubahan ini tidak mengubah endpoint, schema database, CSRF, atau ownership policy.

### Route dan pemilik komponen

| Route | Entry point utama |
| --- | --- |
| `/` | `components/home/HomePage.tsx` |
| `/semua-alat` | `components/home/AllTools.tsx`, daftar alat publik tanpa hero; kartunya (`ToolCards.tsx`) dipakai bersama beranda |
| Tujuh URL alat publik dan tujuh URL alat akun | `components/tools/*Tool.tsx` dengan prop `guest`, dalam `ToolScreen` |
| `/login`, `/admin/login` | AuthScreen dengan role portal masing-masing |
| `/register`, `/auth/[action]`, `/pengaturan`, `/administration/profile` | AuthScreen; action mencakup onboarding, verifikasi, forgot/reset password |
| `/terms` | Penjelasan perilaku aplikasi; teks hukum menunggu T-202 |
| `/akses-ditolak`, `/layanan-tidak-tersedia` | Shared ErrorScreen dan ServiceUnavailable; halaman bantuan publik |
| `/dashboard`, `/alat` | `components/workspace/Dashboard.tsx`, `ToolList.tsx` |
| `/riwayat-dokumen` | `components/history/History.tsx` |
| `/administration` dan users/detail/processes/health/audit/settings/support | `components/admin/*`, `components/support/*`; navigasi di `components/layout/WorkspaceNav.tsx` |

`app/(user)/layout.tsx` memasang AuthGate, yang menampilkan `WorkspaceNav` untuk akun dan Admin (T-215, T-217). Isi di bawah `PageHeading` dibungkus `components/ui/PageBody.tsx`. Route group ini juga menampung console Admin; AuthGate membedakan role berdasarkan URL dan memaksa onboarding sebelum workspace. Ini bukan pengganti dependency authorization backend.

Nama unduhan riwayat dan isi ZIP dibuat `result_filename` di backend: nama ubahan pengguna selalu diberi ekstensi berkas tersimpan bila belum ada (T-201).

`lib/api/client.ts` menangani envelope JSON, `lib/api/files.ts` dan DownloadLink menangani binary, `lib/session.ts` mengirim cookie/CSRF dan koordinasi refresh, sedangkan `lib/api/*` (documents, jobs, tools, support, admin) menghubungkan resource clients.

`useJobPolling` memulai polling 1 detik dengan backoff hingga 10 detik. Error jaringan menghentikan polling; belum ada automatic resume lintas refresh/navigasi. Browser Notification dapat dipakai untuk job selesai bila izin telah diberikan; ini tidak menyediakan background email/push scheduler. Monitoring Admin memuat ulang tiap 15 detik saat terlihat.

Struktur styling menerapkan [pedoman desain](DESIGN.md) (T-198). `app/tokens.css` memuat nilai, `app/base.css` reset dan typography, `app/components.css` komponen bersama, `app/layouts.css` kerangka publik/workspace, dan `app/pages.css` susunan khusus halaman. Tidak ada CSS Module atau inline style selain nilai runtime. Huruf dimuat lewat `next/font` di `app/layout.tsx`, sehingga CSP tidak mengizinkan Google Fonts.

Ukuran, warna, typography, dan interaction states mengacu pada [pedoman visual SmartDoc](DESIGN.md).

Tamu dan akun memakai komponen alat yang sama di `components/tools/`: `ToolScreen` (kerangka, proses, hasil) dan satu komponen per alat. `hooks/useToolRun.ts` menyatukan dua jalur: `useGuestProcess` (respons berkas langsung, tanpa riwayat) dan `useToolProcess` (job 202 lalu polling). Kontrak API, guard pengiriman, status belum pasti dan pemeriksaan kepemilikan tidak berubah. Definisi alat (nama, route, format) dipusatkan di `lib/tools.ts`.

Progres dipusatkan pada `lib/processing-progress.ts`: nilai API finite 0-100 dipakai pada status processing, selain itu indeterminate. Progres unggah berasal dari `XMLHttpRequest.upload` di `lib/upload-request.ts`, dipakai `sessionFetch` hanya bila `onUploadProgress` diberikan. Membatalkan sebelum semua byte terkirim menghentikan request; sesudahnya pembatalan tidak ditawarkan karena server mungkin sudah membuat job. XHR same-origin selalu membawa cookie, termasuk ke `/api/guest/*`; endpoint tersebut tidak membaca sesi dan tidak menulis riwayat.

`components/Result.tsx` (`showSuccess`, `showFailure`, `showResult`) menampilkan hasil aksi dari satu host di root layout sehingga tetap terlihat setelah berpindah halaman (T-220). `components/ui/Modal.tsx` memusatkan native dialog, background inert, scroll lock dan pemulihan fokus untuk panduan, konfirmasi (`ConfirmDialog`), pratinjau layar penuh dan menu HP. Kontraknya mengikuti [aksesibilitas](DESIGN.md#aksesibilitas).

Beranda berisi pilihan alat; setiap alat memiliki URL publik dan memakai `PublicShell` untuk navigasi/footer.

`components/tools/Dropzone.tsx` memvalidasi berkas sebelum diserahkan ke alat, sehingga berkas yang ditolak tidak mengganti pilihan yang ada. `components/ui/TextField.tsx` menyediakan tombol tampil/sembunyi password tanpa mengubah nilai yang dikirim.

```text
smartdoc-frontend/
  app/
    layout.tsx                 # Huruf, CSS, AuthProvider, ToastContainer
    tokens.css base.css components.css layouts.css pages.css
    page.tsx                   # Beranda publik pada /
    konversi/ kompresi/ ...    # Tujuh alat publik
    login/ admin/login/ register/ auth/[action]/
    (user)/
      layout.tsx               # AuthGate dan application shell
      dashboard/ alat/ riwayat-dokumen/ bantuan/ pengaturan/
      converter/ compressor/ ... # Tujuh alat akun
      administration/          # Console Admin
  components/
    ui/                        # Komponen dasar bersama
    tools/                     # Alat, dropzone, pratinjau, proses, hasil
    layout/ home/ auth/ errors/ workspace/ history/ support/ admin/
    DownloadLink.tsx Toast.tsx
  hooks/
    useToolProcess.ts          # Proses akun: kirim, batal, status, pemulihan
    useGuestProcess.ts         # Proses tamu
    useUpload.ts usePreview.ts useJobPolling.ts
  lib/
    tools.ts                   # Daftar tunggal alat, URL dan nama
    upload-request.ts          # XHR dengan progres dan pembatalan
    session.ts                 # Transport cookie/CSRF dan koordinasi refresh
    file-validation.ts format.ts result-chain.ts page-errors.ts
    api/                       # Client per resource
```

Route group tidak mengubah URL publik. Request `/api/*` pada browser memakai Next.js rewrite menuju FastAPI. `API_INTERNAL_URL` menunjuk backend; Docker menggunakan alamat yang dapat dijangkau container frontend, misalnya `http://backend:8000`. Development native memakai `http://127.0.0.1:8001`.

`AuthGate` mengatur UI sesuai sesi, sementara dependency backend memeriksa autentikasi dan kepemilikan secara mandiri. Browser menggunakan HttpOnly access/refresh cookies serta signed session-bound CSRF token yang dapat dibaca client. React Context menyimpan profil/state. Shared transport mengirim credentials, menambahkan CSRF header untuk mutation, mencoba refresh satu kali, dan mengoordinasikan refresh antar-tab menggunakan Web Locks jika tersedia. Transport file dan JSON menggunakan jalur sesi yang sama. localStorage hanya menyimpan preferensi role/session-change, bukan token autentikasi.

Pemulihan cookie CSRF setelah backend restart/pergantian mode: sebelum mutation pada route `/api/auth/*`, transport selalu membaca `/api/auth/csrf` dengan credentials/no-store, lalu mengambil token cookie terbaru untuk header. Bootstrap hanya GET; jika gagal atau dibatalkan, mutation tidak dikirim. Auth mutation dikirim sekali, tanpa mengulang POST yang ditolak. Langkah ini juga mendahului refresh terkoordinasi sehingga token HMAC lama tidak menyebabkan pemeriksaan sesi berhenti pada 403 sebelum refresh token divalidasi. GET biasa tidak menambahkan bootstrap; mutasi non-auth tetap memakai policy transport yang tersedia.

## Backend dan kontrak endpoint

### Kontrak pusat bantuan MVP

Tombol Aksi juga tersedia per kartu SupportList Admin. SupportActionsDialog memusatkan presentasi/pilihan/konfirmasi bagi daftar dan detail; controller mutasi tetap pada halaman agar guard bersama dipertahankan. Daftar menyimpan snapshot tiket terpilih/version saat dialog dibuka, tidak mengambil detail atau menandai pesan dibaca. Sukses menyegarkan daftar dan badge, mempertahankan filter dan mundur satu halaman bila tiket terakhir halaman dihapus. Konflik/outcome unknown menahan tindakan berikutnya sampai Admin menutup dialog dan memperbarui daftar secara eksplisit, tanpa retry otomatis; polling tidak mengganti snapshot konfirmasi. Kontrak API/backend tetap.

Ekstensi tindakan administratif: migration 016_support_force_close memperluas check constraint tiket dengan force_closed tanpa menulis ulang data/riwayat. Downgrade ditolak bila tiket/event force_closed masih ada agar makna penutupan tidak dipalsukan menjadi Done. PATCH status yang sama menerima force_closed hanya untuk Admin dari todo/in_progress/in_review, menaikkan version dan menyimpan satu event secara atomik. Batas aktif mengecualikan done/force_closed; replay reply tetap diperiksa sebelum terminal guard. User tidak dapat membuka kembali force_closed.

DELETE /api/admin/support/{id} menerima JSON {expected_version} (field ekstra ditolak), hanya require_admin dan CSRF. Service mengunci owner lalu tiket, memeriksa version/status done atau force_closed, menghapus support_reads, support_status_events dan support_messages sebelum support_tickets dalam satu transaksi, kemudian mengembalikan envelope sukses null. Tidak menambah endpoint User atau soft-delete fields. Mutasi read memakai lock yang sama untuk bersaing aman dengan delete; tiket yang hilang ketika menunggu lock menghasilkan 404. Akun dan data workspace tidak dihapus; tidak menyalin pesan ke audit/log lain. Tidak ada retry mutasi otomatis setelah outcome unknown.

Presentasi chat SupportDetail memakai SupportMessage.role untuk alignment Admin kiri/customer kanan secara konsisten; mine hanya penanda pengirim saat ini. Composer berada dalam section Percakapan dan memakai handler/guard/attempt yang sama. Payload pesan, receipt, pagination, polling, kontrak backend serta matriks workflow tidak berubah.

SupportList menempatkan pemicu CreateTicket pada action header hanya untuk User. CreateTicket memiliki state modal/draft/attempt dan memakai shared Modal; perubahan tampilan tidak mengubah POST /api/support atau mengizinkan Admin membuat tiket. Draft/nonce hanya berada pada state komponen, dipertahankan ketika dialog ditutup dan dibersihkan setelah keberhasilan terkonfirmasi; unmount mengikuti lifecycle halaman.

Registrasi handler balasan User/Admin dari factory memakai nama fungsi unik sebelum dekorator rate limiter dipasang. Scope tetap support-replies dengan identitas akun yang diverifikasi dan batas FR-09; registrasi dua route tidak boleh menghitung request yang sama dua kali.

Migration 014_support membuat support_tickets (UUID, identity number unik, owner FK, title/kind/status, create_nonce, version, message_count, last_user_sequence/last_admin_sequence, timestamps), support_messages (ticket/author FK, author_role snapshot, sequence, body, nonce, waktu), support_reads (PK ticket/account, sequence) dan support_status_events (ticket/actor, from/to status, version, waktu). Unique owner/create_nonce serta ticket/author/nonce dan ticket/sequence menjaga deduplikasi. Pesan/event tidak diedit/dihapus individual melalui API; penghapusan seluruh tiket mengikuti ekstensi administratif di atas. Paginasi/indeks owner/status/updated_at, ticket/sequence dan receipts menjaga query terbatas; counter unread membandingkan sequence lawan bicara dengan receipt per viewer. Detail membatasi riwayat status pada 50 perubahan terbaru hingga version snapshot tiket yang dibaca.

Router User /api/support memakai require_roles(user), router /api/admin/support memakai require_admin: GET daftar (page/search/status/kind/unread), GET /unread, GET /{id} (before untuk 50 pesan sebelumnya), POST /{id}/messages (body/nonce), PATCH /{id}/status (status/expected_version), POST /{id}/read (sequence). POST /api/support menerima title/kind/body/nonce dan membuat tiket beserta pesan pertama. Status alur normal internal todo/in_progress/in_review/done dipetakan ke label To Do/In Progress/In Review/Done; jenis issue/question/feedback. Admin tidak membuat tiket publik. API menolak nilai status lama atau tidak dikenal dengan 422.

Matriks transisi dipusatkan pada service support: Admin todo→in_progress dan in_progress→in_review; User owner in_review→done/in_progress serta done→in_progress (reopen dengan active_limit). Target di luar kewenangan role ditolak 403; target yang dikenal role tetapi tidak sesuai state ditolak 409. Owner scope/404 dan expected_version/409 diperiksa sebelum write. State yang sama tidak dianggap sukses baru; setiap transisi sah menaikkan version dan mencatat satu status event atomik. Reply hanya menambah message/sequence/version/unread dan tidak membuat status event. Frontend memakai helper workflow untuk tombol/hint sesuai role/state, dengan server tetap menjadi otoritas. Ekstensi force_closed/delete mengikuti kontrak di atas; data/riwayat lama tidak ditulis ulang.

Migration 015_support_statuses memperbarui check constraint status dan memetakan new→todo serta waiting_user→in_review pada support_tickets dan kolom before_status/after_status support_status_events. Nilai in_progress/done tetap; messages/read receipts/identitas, version, nomor tiket dan timestamps tidak diubah. Migration historis 014 dipertahankan, upgrade/downgrade dipetakan secara reversibel dan diperiksa dengan data sintetis pada database disposable. Default model dan pembuatan tiket memakai todo. Aturan workflow aktif mengikuti matriks transisi di atas; locking, atomicity, idempotency, quota, unread serta expected_version tetap berlaku.

Service bersama memusatkan scope, snapshot serializer, locks dan transisi. Mutasi mengunci owner account sebelum ticket; pembuatan dan reopen menghitung batas tiket aktif di bawah owner lock, reply dan status memakai ticket lock, version dinaikkan satu kali per mutasi. Retry nonce diperiksa sebelum batas/status agar request yang sudah berhasil dapat dipulihkan tanpa duplikasi. Status expected_version diperiksa sebelum write; receipt memakai UPSERT GREATEST dengan sequence teramati, bukan penandaan semua pesan terbaru. Tidak meneruskan email/UUID Admin kepada User; respons Admin hanya menambah pengirim tiket. Handler error fitur menyamarkan exception internal agar SQL/body percakapan tidak masuk log umum. API envelope/session/CSRF/no-store mengikuti transport yang tersedia.

Frontend memakai components/support bersama untuk list/detail dengan prop role, lib/api/support untuk DTO/transport dan hook badge dalam WorkspaceNav (satu sumber bagi menu Admin/User). Route /bantuan dan /bantuan/[id], serta /administration/support dan /administration/support/[id]. Halaman dynamic params mengikuti Promise params Next.js terpasang. Polling hanya dokumen terlihat dan tidak overlap, berhenti saat unmount; respons lama diabaikan. Draft dan nonce retry tidak disimpan di localStorage. Pesan dirender sebagai teks React, tidak memakai HTML aktif. Badge/menu disegarkan setelah read/create/reply melalui event lokal tanpa membuat notification service baru.

### Kontrak penguatan Admin P2

Migration 013_security_audit memperluas tabel admin_audit: actor_id/target_id nullable untuk event anonim, outcome/code/request_id, serta before_state/after_state JSONB whitelist status aktif/kuota/jumlah sesi dicabut. Kolom action legacy tetap didukung serializer; tidak mengarang before-state historis. Indeks waktu, aktor, target dan aksi/outcome mendukung filter. Event keberhasilan dibuat sebelum commit akun/sesi; event gagal ditulis terpisah sesudah rollback request. Middleware hanya mencatat login password dan error API Admin, tanpa membaca body/query/header credentials. API GET /api/admin/audit menerima page, since/until (ISO waktu berzona), actor_id/target_id (UUID), action (allowlist), outcome (success/failure); interval terbalik ditolak 422. Respons menambahkan outcome, code, request_id, before, after; metadata lama is_active/storage_quota_mb tetap kompatibel.

Login memakai app/core/login_throttle.py untuk reserve counter per pasangan email/IP sebelum password verification, lintas portal. Instance kedua `account_throttle` menghitung per email tanpa IP (10 per 15 menit, T-195); hitungan dihapus setelah password benar atau reset password, dan entri terlama dibuang bila kapasitas penuh agar banjir email acak tidak mengunci semua login. Tidak memakai session/JWT sebagai identitas limit login. Dummy bcrypt disimpan konstan dengan cost yang sama dengan hash default; tidak membuat hash setiap request. Rincian batas/retensi dan keterbatasan deployment ada di security.md. Frontend next.config.ts menerapkan header halaman dan pengecualian SAMEORIGIN untuk API preview; source CSP/headers terpusat pada lib/security-headers.ts.

`PATCH /api/admin/users/{user_id}` menerima `{is_active, expected: {is_active}}` (kuota dihapus pada migration 022); kedua objek menolak extra fields. Snapshot wajib diperiksa setelah `lock_account` dan sebelum mutasi akun/sesi. Perbedaan menghasilkan 409 tanpa perubahan akun/sesi atau event keberhasilan; middleware P2 mencatat event kegagalan terpisah. Payload tanpa snapshot 422. Frontend menyimpan draft status secara terpisah dari snapshot server, memblokir submit ulang snapshot konflik, dan memakai snapshot baru hanya setelah GET ulang sukses. Session revocation serta audit keberhasilan tetap satu transaksi ketika perubahan diterima.

`app/api/` mengelompokkan HTTP endpoint menurut fitur/resource. `app/schemas/` berisi shared request validation, `app/services/` berisi document engines, `app/models/` berisi ORM models, dan `app/core/` berisi konfigurasi, security, storage containment, concurrency, serta response helpers.

Inventaris berikut diekstrak dari decorators router pada source code; handler merujuk modul dalam `app/api/`. Ada 62 route aplikasi pada router, ditambah tiga route root/health.

| Method | Endpoint | Akses | Handler |
| --- | --- | --- | --- |
| GET | `/api/admin/overview` | Admin | `admin.overview` |
| GET | `/api/admin/jobs` | Admin | `admin.jobs` |
| GET | `/api/admin/health` | Admin | `admin.health` |
| GET | `/api/admin/settings` | Admin | `admin.service_settings` |
| GET | `/api/admin/users` | Admin | `admin.users` |
| GET | `/api/admin/users/{user_id}` | Admin | `admin.user_detail` |
| PATCH | `/api/admin/users/{user_id}` | Admin | `admin.update_user` |
| POST | `/api/admin/users/{user_id}/revoke-sessions` | Admin | `admin.revoke_sessions` |
| GET | `/api/admin/audit` | Admin | `admin.audit_log` |
| GET | `/api/auth/csrf` | Publik; menerbitkan CSRF | `auth.csrf` |
| GET | `/api/auth/google/config` | Publik; capability lokal saja | `google_auth.config` |
| POST | `/api/auth/google/start` | CSRF; link memerlukan sesi User aktif | `google_auth.start` |
| GET | `/api/auth/google/callback` | State/browser binding sekali pakai | `google_auth.callback` |
| POST | `/api/auth/register` | Publik; CSRF untuk mutations | `auth.register` |
| POST | `/api/auth/login` | Publik; CSRF untuk mutations | `auth.login` |
| POST | `/api/auth/admin/login` | Publik; CSRF untuk mutations | `auth.admin_login` |
| GET | `/api/auth/me` | Akun aktif | `auth.me` |
| PATCH | `/api/auth/profile` | Akun aktif | `auth.edit_profile` |
| POST | `/api/auth/refresh` | Publik; CSRF untuk mutations | `auth.refresh` |
| POST | `/api/auth/logout` | Publik; CSRF untuk mutations | `auth.logout` |
| POST | `/api/auth/resend-verification` | Publik; CSRF untuk mutations | `auth.resend` |
| POST | `/api/auth/forgot-password` | Publik; CSRF untuk mutations | `auth.forgot` |
| POST | `/api/auth/verify-email` | Publik; CSRF untuk mutations | `auth.verify_email` |
| POST | `/api/auth/reset-password` | Publik; CSRF untuk mutations | `auth.reset_password` |
| POST | `/api/compressor/process` | Akun aktif dan owner bila terkait resource | `compressor.compress_file` |
| POST | `/api/converter/process` | Akun aktif dan owner bila terkait resource | `converter.convert_file` |
| GET | `/api/documents` | Akun aktif dan owner bila terkait resource | `documents.list_documents` |
| POST | `/api/documents/first-page-preview` | Akun aktif dan owner bila terkait resource | `documents.generate_first_page_preview` |
| GET | `/api/documents/{doc_id}/download` | Akun aktif dan owner bila terkait resource | `documents.download_document` |
| GET | `/api/documents/{doc_id}/preview` | Akun aktif dan owner bila terkait resource | `documents.preview_document` |
| GET | `/api/documents/{doc_id}/activity` | Akun aktif dan owner bila terkait resource | `documents.document_activity` |
| GET | `/api/documents/{doc_id}` | Akun aktif dan owner bila terkait resource | `documents.get_document` |
| PATCH | `/api/documents/{doc_id}` | Akun aktif dan owner bila terkait resource | `documents.rename_document` |
| DELETE | `/api/documents/{doc_id}` | Akun aktif dan owner bila terkait resource | `documents.delete_document` |
| POST | `/api/documents/batch-delete` | Akun aktif dan owner bila terkait resource | `documents.batch_delete_documents` |
| POST | `/api/documents/batch-download` | Akun aktif dan owner bila terkait resource | `documents.batch_download_documents` |
| POST | `/api/guest/preview` | Publik | `guest.guest_preview` |
| POST | `/api/guest/{feature}` | Publik | `guest.guest_process` |
| GET | `/api/jobs/{job_id}` | Akun aktif dan owner bila terkait resource | `jobs.get_job_status` |
| POST | `/api/merger/info` | Akun aktif dan owner bila terkait resource | `merger.get_merger_document_info` |
| POST | `/api/merger/process` | Akun aktif dan owner bila terkait resource | `merger.merge_files` |
| POST | `/api/splitter/info` | Akun aktif dan owner bila terkait resource | `splitter.get_document_info` |
| POST | `/api/splitter/process` | Akun aktif dan owner bila terkait resource | `splitter.split_document` |
| POST | `/api/watermark/process` | Akun aktif dan owner bila terkait resource | `watermark.process_watermark_or_security` |
| GET | `/`, `/health`, `/ready` | Publik | `main.root`, `main.health_check`, `main.readiness` |

FastAPI juga menyediakan `/docs`, `/redoc`, dan `/openapi.json` secara default. Payload fitur banyak dikembalikan melalui JSONResponse manual; OpenAPI belum menjadi sumber lengkap tipe respons. Frontend memelihara interface sendiri di `lib/api/*types.ts`.

Endpoint privat menerima HttpOnly session cookies atau Bearer token eksplisit; cookie mutations membutuhkan signed CSRF header. Registrasi, login, dan tindakan email bersifat publik dengan CSRF protection. Respons JSON menggunakan `{success, data, message, error}`; login mengembalikan profil tanpa raw token. Endpoint file mengembalikan binary. Input tidak valid menggunakan 400/422, ukuran berlebih 413, dan resource tidak tersedia/tidak dimiliki 404. Mode atau parameter numerik tidak valid ditolak sebelum job dibuat.

## Role, autentikasi, dan sesi

### Implementasi milestone auth

Semua access JWT wajib membawa `sid`, issuer `smartdoc`, audience `smartdoc-api`, `token_use=access`, `iat`, `exp`, UUID subject dan token_version nonnegatif. Bearer menggunakan pemeriksaan sesi yang sama dengan cookies; JWT stateless lama tidak diterima. Tidak ada endpoint penerbitan token service terpisah.

Mutations lifecycle memakai account row lock sebagai urutan pertama, lalu session/action token row. Login memverifikasi password dan status di bawah account lock. Refresh mempertahankan absolute expiry; replay mencabut semua sesi. Reset/verify mencari owner token terlebih dahulu, mengunci akun lalu membaca ulang token dengan lock sehingga token sekali pakai dan status terbaru dinilai setelah menunggu. Admin revoke/suspend berbagi urutan account-before-session.

Logout mengembalikan `data.scope=account` dan `revoked=true` hanya setelah revocation commit untuk refresh token dikenal yang belum expired, termasuk row yang telah dirotasi. Kasus lain membersihkan cookies dengan `scope=browser`, `revoked=false`; pesan tidak mengklaim perangkat lain keluar. Lifetime access cookie/token dibatasi remaining session lifetime. Expired refresh ditolak sebelum replay revocation. CLI credentials update juga mencabut sesi di bawah account lock. Race tests memakai koneksi PostgreSQL independen dan assert tidak ada sesi yang bertahan setelah revocation yang berhasil.

Batas kepercayaan dan ketentuan keamanan lintas modul tersedia di [security.md](security.md).

Guest merupakan pengunjung tanpa autentikasi, bukan database account/JWT role. Halaman publik `/konversi`, `/kompresi`, `/pisah-halaman`, `/gabung-berkas`, `/watermark-sandi`, `/atur-halaman`, dan `/nomor-halaman` berbagi navbar/footer. Private tools tetap memerlukan autentikasi. Public tools menggunakan IP-based rate limits, batas request/file/page, dan bounded concurrency.

Berkas Guest memakai direktori unik `temp/guest/request-*`, dihapus setelah respons selesai atau saat error/disconnect. Startup menghapus crash leftovers. Download memakai `Cache-Control: no-store`; Blob browser hanya dipertahankan hingga reset/navigasi. Guest tools tidak menyimpan history akun, termasuk ketika pengunjung sedang login.

Guest PDF page tools menambah nilai `organizer` dan `page_numbers` pada POST `/api/guest/{feature}` tanpa mengubah kontrak tools lama. Kedua fitur hanya menerima satu PDF valid. `organizer` menerima multipart `page_order` berupa JSON array nomor halaman 1-based dan `page_rotations` berupa JSON array sudut tambahan yang sejajar dengan urutan hasil; masing-masing dibatasi 10.000 karakter, panjang sama dengan jumlah halaman, tanpa duplikat/halaman hilang dan sudut integer 0/90/180/270 (boolean ditolak). `page_numbers` menerima `number_start` integer 1–999999 dan `number_position` enum `top-left/top-center/top-right/bottom-left/bottom-center/bottom-right`, default 1 dan bottom-center. Input invalid menghasilkan 4xx tanpa output tersedia. Engine sinkron dijalankan melalui disposable worker `run_engine`; hasil melewati validasi PDF dan lifecycle TemporaryDownload yang sama. Tidak ada perubahan schema, dependency baru atau persistence. UI memakai `/atur-halaman` dan `/nomor-halaman`, komponen form PDF bersama, serta panel hasil/privasi Guest bersama. Pointer/keyboard sorting dipusatkan bersama pengurutan berkas agar cancellation dan disabled guard konsisten.

Login User menuju `/dashboard`, Admin menuju `/administration`, dan logout menuju `/`. Portal login adalah `/login` dan `/admin/login`. Login dengan role yang salah menghasilkan 403 tanpa token. Kedua endpoint login berbagi batas 15 percobaan per menit per client. Registrasi menerima email/password/confirm_password/accept_terms, menolak field tambahan seperti role, dan membuat User unverified. Link verifikasi/reset sekali pakai masuk ke local inbox development; verifikasi membuat sesi dan onboarding mengumpulkan display_name dan menetapkan timezone Asia/Jakarta.

Frontend memisahkan workspace User dari console Admin: users, processes, health, audit, settings, dan profile. Route monitoring frontend adalah `/administration/processes`, sementara API-nya `/api/admin/jobs`. AuthGate menolak navigasi silang sebelum memasang isi halaman, sedangkan `/api/admin/*` memeriksa role Admin dari database. `require_admin` menggunakan role akun terkini, bukan hanya JWT claim. Akun nonaktif dan role tidak didukung ditolak. Console tidak memberi akses dokumen/agenda pribadi akun lain.

Cookie browser membawa satu sesi saat ini; beberapa perangkat dapat memiliki sesi database masing-masing. Logout menaikkan token version akun dan mencabut sesi lintas perangkat; browser membersihkan state sesi setelah konfirmasi server. Expiry mengarahkan ke portal role terakhir. Migration 006 menambahkan cookie sessions, membatalkan JWT lama, dan menandai akun lama verified untuk mempertahankan akses lokal. Registrasi baru wajib verifikasi.

Migration `004_restrict_user_roles` menambahkan CHECK constraint untuk `user`/`admin`. Migrations berjalan saat startup. Provisioning eksplisit memakai `seed_user.py --username NAME --email EMAIL --role admin` atau `--role user`; role assignment tidak tersedia dalam registrasi publik.

Private processing menghasilkan `job_id` dan `document_id`. FastAPI BackgroundTasks mengorkestrasi tiga execution slots. Admission memakai transaction advisory lock untuk default maksimum dua job pending/processing per akun dan dua belas global, sebelum staging working files, serta memeriksa free disk. Satu backend memegang runtime lock; beberapa Uvicorn workers pada database yang sama tidak didukung. Restart menandai proses terputus sebagai gagal dan memberi expiry pada unsaved working files. Saved sources dipertahankan; tidak ada distributed queue atau automatic resume.

Historical migrations dan kolom database tetap dipertahankan untuk kompatibilitas data. Route serta active ORM fields OCR/template telah dihapus.

### Google OpenID Connect lokal

`api/google_auth.py` menyediakan `GET /api/auth/google/config` (`enabled`), `POST /api/auth/google/start` (JSON `intent=login|link`, respons `authorization_url`) dan `GET /api/auth/google/callback`. Ketiganya memakai envelope atau redirect tetap; start memerlukan CSRF, link memerlukan sesi User. `services/google_auth.py` membatasi provider endpoint, membentuk PKCE/nonce, menukar code dan memverifikasi ID token dengan PyJWT/JWKS RS256. Setelah valid, login memakai create_session/set_session_cookies yang ada; link mempertahankan sesi lama. `/me`/profil menambahkan boolean `google_linked` dan `needs_password` (Google account belum mempunyai password lokal), tanpa Google subject/token/hash. PATCH profile menerima password/confirm_password opsional pada schema, tetapi wajib saat needs_password; field password ditolak jika akun sudah mempunyai password. Validasi mengikuti minimum 8 karakter dan maksimum 72 byte UTF-8, konfirmasi harus sama. Account lock lalu session lock memeriksa ulang status/version/revocation/expiry. Penyimpanan password bcrypt dan profil dilakukan atomik; seluruh sesi lama dicabut dan sesi browser aktif dirotasi dengan absolute expiry lama. Update profil biasa tidak mengganti password/sesi.

Migration `012_google_auth` menambahkan `users.google_sub` String(255) unique nullable dan membuat `hashed_password` nullable; akun lama tetap utuh. Tabel `google_oauth_attempts`: id UUID PK, state_hash String(64) unique, binding_hash String(64), intent String(10), accept_terms/remember_me Boolean, nullable user_id/session_id UUID FK, nullable token_version Integer, expires_at DateTime berindex dan used_at DateTime nullable. Record consumed dengan conditional UPDATE RETURNING yang committed sebelum provider request. Login/link kemudian mengunci akun sebelum sesi; unique identity/email race gagal aman tanpa orphan account/sesi. Attempts menyimpan metadata sementara, bukan provider tokens. Kolom accept_terms/remember_me dari migration 012 dipertahankan untuk kompatibilitas schema dan diisi false pada attempt baru; tidak menjadi input start atau syarat callback. Login Google selalu memakai durasi sesi standar, termasuk attempt lama yang belum kedaluwarsa. Downgrade ditolak jika masih ada Google-only account agar tidak kehilangan akses.

Settings menambahkan GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET/GOOGLE_REDIRECT_URI (secret tidak masuk repr). Konfigurasi lengkap mengaktifkan Google hanya untuk APP_ENV development dan FRONTEND_URL loopback; URI callback wajib origin yang sama, path `/api/auth/google/callback`, tanpa query/fragment/userinfo. `GoogleAuth` pada AuthScreen memeriksa capability, menampilkan tombol login langsung atau linking/status profil. Error callback hanya kode allowlist; routing berhasil menuju onboarding/dashboard. Detail keamanan di [security](security.md#csrf-cookies-dan-origin), tampilan di [DESIGN](DESIGN.md).

## Lifecycle job dan keutuhan dokumen

### Payload JSON dan autentikasi

| Operasi | Payload atau aturan |
| --- | --- |
| Register | email, accept_terms; extra fields (termasuk password) ditolak |
| Login User/Admin | email, password, remember_me default false; JSON, bukan OAuth form; hanya portal dengan role sesuai |
| Verify email | token, password minimal 8 karakter/maksimal 72 byte UTF-8, confirm_password; password ditetapkan dan menghasilkan profil serta session cookies |
| Forgot/resend | email; respons generik untuk membatasi informasi keberadaan akun |
| Reset password | token dan password baru; konfirmasi password tidak merupakan field schema backend |
| Profile | display_name 1–100 karakter setelah aturan trim dan timezone literal Asia/Jakarta (default jika tidak dikirim); nilai lain ditolak 422; sekaligus menandai onboarding selesai |
| Refresh/logout | Tidak memerlukan payload JSON; refresh cookie dan CSRF menjadi input sesi |
| Admin update user | `is_active` dan `expected.is_active` diperlukan; field kuota/role ditolak sebagai extra field |

Extra fields ditolak pada schema auth/Admin. Nilai enum dan rentang lainnya mengikuti source handler, bukan hanya label UI.

### Input/output document tools

| Fitur | Input dan opsi utama | Output |
| --- | --- | --- |
| Converter | DOCX/XLSX/PPTX ke PDF; JPG/JPEG/PNG satu atau banyak ke PDF; PDF ke DOCX/JPG/PNG | PDF/DOCX; PDF ke gambar Guest selalu ZIP, privat satu halaman berupa gambar dan banyak halaman ZIP |
| Compressor | PDF, DOCX, XLSX, PPTX, JPG/JPEG/PNG; kualitas dari konfigurasi server | Format sumber; salinan valid dapat dikembalikan saat ukuran tidak berkurang |
| Splitter | PDF/DOCX; privat `extract_range`, `fixed_interval`, `all_single`; Guest `range`, `chunks`, `all` | Ekstraksi rentang PDF atau DOCX; chunks/single pages berupa ZIP |
| Merger | Format converter; privat `sequence`/`insert`, Guest `combine`/`insert`; insert tepat dua input, `start`/`end`/`custom` | PDF; Office/gambar dikonversi terlebih dahulu |
| Watermark | PDF/DOCX; teks dan/atau password; opacity, angle, font_size, color_hex | PDF; password memakai AES-128 pada engine pypdf |
| Atur halaman (Guest) | Satu PDF; urutan lengkap dan rotasi tambahan per halaman | PDF, seluruh halaman tetap ada tepat sekali; clone catalog/page references dipertahankan saat menyusun page tree |
| Nomor halaman (Guest) | Satu PDF; nomor awal dan enam posisi | PDF; overlay nomor mengikuti crop dan rotasi tampilan tanpa mengubah source boxes/rotation |

Tujuh private process endpoints menggunakan multipart `file` atau repeated `files`; `custom_title` tersedia sesuai handler. Input dokumen tersimpan dan opsi simpan ke workspace tidak tersedia ([FR-04](PRD.md#fr-04--penyimpanan-dokumen-dihapus)). Guest memakai repeated `files`, serta mengirim hasil secara sinkron tanpa job polling.

`POST /api/merger/info` mengembalikan `filename`, `file_size`, `total_pages`, serta `thumbnail` dan `thumbnails` satu halaman pertama untuk PDF/Office. Input gambar menghasilkan `total_pages=1` dan `thumbnails=[]`; uploader membuat preview gambar lokal. `POST /api/splitter/info` menerima PDF/DOCX dan mengembalikan metadata serta `thumbnails` seluruh halaman. `POST /api/documents/first-page-preview` mengembalikan `thumbnail`, `thumbnails`, `total_pages`, `filename` untuk halaman `page` yang dipilih (default 1); dengan form `all_pages=true`, `thumbnails` berisi seluruh halaman (T-214). Pratinjau seluruh halaman memakai `render_preview_pages` bersama: JPEG 110 DPI sampai 10 halaman, 80 DPI sampai 25, selebihnya 60, agar ukuran respons tetap terkendali. Ketiganya memakai envelope JSON, autentikasi dan batas preview yang sudah ada. Handoff info ke uploader tidak menyimpan hasil di cache lintas sesi.

Ukuran per-file PPTX pada backend validator adalah 100 MB, tetapi total batch normal tetap 35 MB. Pengecualian total 100 MB berlaku pada kompresi PPTX. Frontend opt-in `allowLargePptx` dipakai kompresi; converter/merger tetap memakai batas biasa. Jadi dukungan kompresi 100 MB tidak berarti setiap tool menerima PPTX 100 MB.

Request JSON menggunakan envelope `{success, data, message, error}`, sedangkan hasil download memakai binary. Private process endpoints umumnya mengembalikan 202 dengan `job_id` dan `document_id`; pembuatan resource (misalnya tiket bantuan) menggunakan 201. Error mencakup 400/422 untuk input, 401 untuk autentikasi, 403 untuk izin/origin, 404 untuk resource tidak dimiliki, 409 untuk konflik/state, 410 untuk hasil sementara tidak tersedia, 413 untuk batas ukuran, 429 untuk kapasitas/rate limit, dan 503 untuk layanan tidak siap.

| Resource | Pagination dan batas aktual |
| --- | --- |
| History `/api/documents` | page default 1, limit default 10/maksimum 100; `total_items`, `total_pages`, `items` |
| Activity dokumen | page/limit default 25, maksimum 100 |
| Admin users | 10 per halaman; pencarian email |
| Admin jobs/audit | 25 per halaman; jobs memiliki filter feature/status/period |
| Batch download/delete | Maksimum 100 IDs |

### Transisi job

Kontrak tahap 2: `useJobPolling` menyediakan retry pembacaan yang mempertahankan job ID dan membedakan kegagalan transport/kontrak dari terminal job. Tools privat mengikuti pola ini; submit memakai penjaga sinkron dan melepas submitting pada setiap hasil. Shared API transport mempertahankan status HTTP, menolak envelope malformed, dan memakai pesan jaringan aman. Serializer `core/datetime_utils.py` memusatkan UTC ISO 8601 dengan `Z`. Job status tidak mengekspos `str(exception)`; code allowlist dan pesan publik berlaku untuk job lama maupun baru. Watermark start mengirim boolean `has_password`, bukan password. Converter menerapkan penamaan input tunggal/batch secara konsisten.

History tahap 2 mengambil daftar dan `feature_counts` agregat owner dalam satu respons `/api/documents`; counts berlaku untuk seluruh history owner, mengecualikan OCR legacy, tanpa dipotong page size. Frontend tidak meminta limit 1000 yang melampaui kontrak maksimum 100. Query lama diabaikan ketika filter/page berubah atau komponen dilepas; kegagalan read tetap mempunyai retry tanpa mutation.

Cleanup tahap 2 mencakup staging sebelum commit pada splitter/watermark, intermediate DOCX/PDF splitter, direktori halaman converter, dan ZIP parsial. Hanya path yang dibuat operasi terkait dan berada pada storage root yang dapat dibersihkan; engine/worker dihentikan dan ditunggu dahulu. Arsip converter dijalankan melalui worker engine agar timeout tetap berlaku. Optimasi buffer gambar, perubahan admission/execution limits, deployment, dan fitur deferred tetap di luar tahap ini.

LibreOffice menggunakan workspace `<output_path>.office-work` milik satu operasi untuk output antara, sehingga kegagalan/timeout tidak meninggalkan PDF dengan nama input di direktori hasil bersama. Profil engine memakai direktori pendek `smartdoc-lo/<hash-output>` dalam OS temporary directory agar path internal profil tetap kompatibel dengan Windows. Hash berasal dari absolute output path server, bukan nama/path dari client; cleanup memvalidasi root temporary dan menolak symlink sebelum menghapus profil terkait. Caller cleanup mengenali workspace dan profil operasi setelah worker berhenti; Guest mewarisi output workspace dalam direktori request yang dihapus secara rekursif.

- `services/document_jobs.py` memusatkan start/complete/fail untuk lima private tools. State Job/Document committed bersama. Completion memerlukan output non-empty, termasuk ketika compressor mengembalikan salinan tanpa perubahan. Failure melakukan rollback sebelum mencatat kegagalan dan menghapus input/output yang ditentukan dalam storage.
- `services/job_recovery.py` mengelola single-runtime PostgreSQL lock. Interrupted documents memperoleh TTL dan dibersihkan melalui `cleanup_expired_results`; incomplete outputs tidak dapat diunduh.
- Download/preview output mengembalikan 409 untuk dokumen yang belum selesai. Batch download hanya menyertakan completed documents. Guest tetap memakai lifecycle temporary files terpisah tanpa history.
- `core/workers.py` menjalankan CPU engines melalui `run_engine` dalam spawned processes dengan timeout/cancellation, lalu reap sebelum cleanup. Windows Job Objects mencakup descendants; Linux menggunakan process groups. `run_sync` untuk I/O singkat menunggu thread selesai. Async wrappers external engine juga reap subprocess pada cancellation. Ini bukan durable queue atau klaim bahwa seluruh legacy helper telah diisolasi.
- `core/page_ranges.py` menjadi strict parser bersama: one-based input, zero-based output terurut dan unik, serta penolakan input malformed, reversed, atau out-of-bounds. Job privat memeriksa page count setelah konversi Word jika diperlukan.
- `services/documents.py` berbagi ownership filtering, counting, dan stable pagination untuk history. Record OCR historis dan upload workspace lama dikeluarkan dari daftar dan counts.
- Frontend akun/Admin memanggil resource clients; kontrak data berada di luar komponen UI. File validation, format ukuran, session transport, serta binary responses memiliki implementasi bersama. Preview/info rendering dan halaman tools besar masih menjadi kandidat refactor.

## Kompresi PPTX Seimbang

Penguatan resource: `core/uploads.py` melakukan staging PPTX ke disk dalam chunk 1 MB, memakai validator ukuran dan archive yang sama. Guest compressor dan private compressor memakai helper ini. Batas tool tetap berlaku.

`services/compressor/pptx_archive.py` memisahkan lifecycle PPTX dari optimasi legacy DOCX/XLSX. Validator menerima bytes atau path/file sehingga engine tidak membaca seluruh container. Sebelum fallback diizinkan, hash seluruh input parts dihitung secara streaming sekaligus memeriksa CRC. Entry besar yang tidak dioptimalkan disalin dengan chunk terbatas; optimasi raster dibatasi 32 MB encoded dan default 8 juta pixels (`MAX_PPTX_IMAGE_PIXELS`). Gambar di atas budget tetap disalin utuh. Output sementara berada di direktori tujuan, diperiksa terhadap batas archive dan manifest komponen, lalu dipublikasikan melalui atomic replace. Jika kandidat gagal, salinan sumber valid dipublikasikan melalui cara yang sama. Staging/commit failures membersihkan berkas baru; tidak ada automatic retry mutation.

Temporary output PPTX memakai nama turunan ID output yang didaftarkan dalam `Document.source_paths`. Timeout/cancellation compressor menunggu penghentian worker lalu menandai gagal dan membersihkan staging. Setelah crash/restart, lifecycle recovery dan TTL memakai daftar path yang sama sehingga temporary output tidak menjadi orphan tanpa record. Tidak ada publikasi output parsial. Startup menolak konfigurasi request yang lebih kecil daripada batas file/batch ditambah margin multipart 2 MB.

Batas RAM tidak dinyatakan sebagai SLA proses: decode gambar, multipart parser, filesystem cache, concurrent requests, dan proxy tetap memakai resource. Load/deployment checks mengikuti milestone rilis. Next.js local/self-hosted menerima batas proxy 202 MB; [Vercel Functions](https://vercel.com/docs/functions/limitations#request-body-size) mempunyai hard payload limit 4,5 MB bila request melewati Function. External rewrites merupakan jalur reverse proxy tersendiri; dukungan upload/deadline pada deployment Vercel belum dibuktikan oleh pengujian lokal. Deployment besar memerlukan ingress/backend yang mendukung body dan timeout tersebut.

`services/compressor/pptx_images.py` menerapkan optimasi JPEG/PNG yang sama dengan versi Seimbang yang diuji pada file pengguna. Default `COMPRESSION_PPTX_MODE=balanced`; `lossless` mempertahankan seluruh byte isi komponen. JPEG memakai kualitas default 85 dan mempertahankan APP metadata, termasuk EXIF orientation. PNG memakai optimasi warna dengan pemeriksaan error warna, metadata, resolusi, dan alpha channel. Gambar animasi, color-key transparency, format/mode yang tidak didukung, precision yang tidak aman, atau hasil yang tidak lebih kecil menggunakan data asli.

`services/compressor/pptx_archive.py`, dipanggil oleh `office.compress_pptx`, mempertahankan daftar/urutan komponen dan archive comment. Seluruh komponen selain gambar yang dioptimalkan dibandingkan dengan SHA-256. Gambar dioptimalkan divalidasi terlebih dahulu dan hash hasilnya diperiksa kembali sesudah ZIP ditulis. Bila ada komponen hilang/berubah tidak sesuai, hasil diganti dengan salinan sumber. Slide XML, teks, notes, relasi, font, chart, embedded objects, dan media lain tetap utuh.

Batas PPTX adalah 100 MB, request multipart 102 MB, 20.000 internal entries, 512 MB total dekompresi, dan 200 MB per entry. Office lain tetap memiliki batas entry tersendiri. Duplicate entries memiliki error terpisah dari component-count limit. Resolusi dan transparansi gambar dipertahankan; warna/detailnya dapat berubah. Kompresi PPTX tidak memanggil rendering preview PDF. Guest dan User memakai engine bersama; UI menampilkan ukuran output aktual dari berkas/job.

## Administrasi dan privacy

`services/admin_reporting.py` memakai response projections eksplisit. `/api/admin/jobs` tidak mengambil raw job error atau join private documents; hanya process metadata dan `PROCESS_FAILED`, dengan feature/status filters serta pagination. Monitoring awal menampilkan seluruh active jobs lintas tanggal. History default 24 jam berdasarkan creation time, dengan pilihan 7 hari/all-time; filter waktu tidak menghapus record. Audit mengklasifikasikan account/session actions yang dikenal dan menyembunyikan arbitrary free text.

Daftar akun berisi 10 record, job/audit 25, dengan total counts. `GET /api/admin/users` menerima `search` (nama/email, wildcard di-escape) dan `group` (`inactive`, `unverified`), serta mengembalikan `id`, `email`, `display_name`, `role`, `is_active`, `email_verified`, `created_at` dan `counts` per kelompok untuk pencarian yang sama (T-219). Pagination hanya muncul di atas 10 akun. Seluruh baris adalah tautan ke `/administration/users/[id]`. `/api/admin/users/{id}` mengembalikan allowlisted account metadata.

Status changes dan session revocation berada di detail akun. Password hashes, session tokens, dan isi dokumen tidak dikembalikan. Akun tidak ditemukan menghasilkan 404; non-Admin ditolak. Mutations dicatat dalam audit. Suspend mengunci account row dan mencabut sesi; Admin tidak dapat disuspend dari panel. Ownership policy tetap berlaku pada download.

Overview mengambil statistik workspace jobs 24 jam; Guest activity tidak dihitung/disimpan sebagai history. `/api/admin/health` memeriksa database, metadata/permission storage, dan engine discovery tanpa membaca dokumen atau membuka filesystem paths. `/api/admin/settings` menampilkan allowlist limits/privacy read-only tanpa environment dump/credentials, termasuk batas PPTX. `components/admin` berisi layar terpisah dan shared loading/error/pagination. Monitoring refresh tiap 15 detik saat terlihat; health diperiksa sesuai request. Hak operator infrastruktur terpisah dari izin aplikasi.

## Resource workspace dan engine lokal

### Startup, storage, dan deployment

Startup memegang PostgreSQL advisory runtime lock, menjalankan Alembic upgrade head, menandai job terputus, membersihkan expired results dan Guest orphans, menyiapkan direktori, lalu memasang cleanup loop satu jam. Kegagalan runtime lock atau migration menggagalkan startup. Shutdown membatalkan loop dan menutup engine database.

Storage native default relatif terhadap working directory backend; Docker menggunakan `/app/storage` dengan bind mount root repository. Direktori `documents/originals` hanya berisi upload workspace lama yang dibersihkan melalui TTL migration 022; private process handlers memakai `work/` untuk input dan `results/` untuk output. Preview/info dan batch ZIP memakai `temp/`; Guest memakai `temp/guest/request-*`. Startup juga membuat `documents/outputs` dan `temp/uploads`/`temp/processing`, tetapi direktori tersebut bukan lokasi utama private process handlers saat ini. TTL mengikuti status database, bukan sekadar nama direktori.

Private completion menghapus working sources setelah output tersedia dan memberi hasil `expires_at` sesuai `TEMP_FILE_TTL_HOURS`. Remove/expiry mengosongkan path, mempertahankan row serta history.

Generic cleanup menyapu `temp` secara rekursif berdasarkan umur file. Cleanup `work`/`results` mengikuti record database melalui complete/fail/expiry; tidak ada generic orphan sweep untuk dua direktori tersebut. Compressor membersihkan staging saat validasi/write/commit gagal dan mendaftarkan temporary output PPTX untuk cleanup/recovery. Watermark/splitter masih memiliki staging sebelum commit tanpa cleanup menyeluruh; bagian tersisa dicatat pada T-064.

Pengiriman email auth (T-191): `app/services/mail.py` membangun pesan teks verifikasi/reset; transport `local` menulis `.eml` (development saja), transport `smtp` membuka `SMTP_SSL` atau `SMTP` + `STARTTLS` dengan `ssl.create_default_context()`, lalu login bila `SMTP_USERNAME` diisi. Dipanggil lewat `asyncio.to_thread` dari `send_action`; sejak T-196 register/resend/forgot hanya menjadwalkan `BackgroundTasks`; tugas membuka sesi database sendiri, commit token lalu mengirim, dan kegagalan hanya dicatat. `mail_throttle` (memori satu proses) membatasi 3 per alamat/jenis per 15 menit. Tidak ada retry otomatis.

Identitas rate limit (T-190): `app/core/client_ip.py` menyediakan `client_ip(request)` yang dipakai limiter default (fallback akun tanpa JWT), limiter Guest preview/process, shared limit login dan `login_throttle`. Bila `TRUST_PROXY=false` atau peer langsung bukan anggota `TRUSTED_PROXY_CIDRS`, hasilnya alamat peer. Bila dipercaya, urutannya: entri pertama `X-Vercel-Forwarded-For` yang merupakan IP valid, entri terakhir `X-Forwarded-For` yang valid (ditulis Caddy dari koneksi TCP-nya), lalu alamat peer. Nilai yang bukan IP diabaikan. Di production, Caddy di host meneruskan ke container melalui gateway Docker, sehingga peer backend adalah alamat gateway privat.

Temporary processing memakai kapasitas disk server. Kuota Riwayat per akun ([FR-12](PRD.md#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp)) diperiksa di `admit_job` di bawah advisory lock admission: jumlah `output_size` dokumen milik akun dengan status `done`, `output_file` tersedia dan `expires_at` belum lewat dibandingkan `USER_HISTORY_QUOTA_MB`; bila mencapai kuota, 409 dikembalikan sebelum dokumen/job dibuat. `GET /api/documents` menyertakan `history_quota {used_bytes, limit_bytes}`. Tools Guest memakai `settings.guest_max_size_for_extension()` dan `GUEST_MAX_TOTAL_UPLOAD_MB` sebagai batas atas pada `validate_and_read_upload`/`stage_pptx_upload`, termasuk preview Guest; validator kategori User tetap menjadi batas maksimum. Free-disk admission bukan reservasi seluruh ukuran output/dekompresi. Guest menolak slot execution yang tidak tersedia, sedangkan private admission menghitung pending/processing jobs pada database. `EXECUTION_SLOTS` mengatur semaphore eksekusi bersama (default 3, profil VPS 1), terpisah dari batas admission. Preview memiliki semaphore tersendiri satu slot dan LibreOffice satu slot. Semuanya berada pada satu backend runtime. Budget container opsional terdapat pada [README](README.md#menjalankan-melalui-docker-compose).

Compose menunggu `/ready` sebelum frontend dimulai dan database health sebelum backend. `/health` hanya menunjukkan proses backend hidup. `/ready` menguji database, storage write, dan free disk; admin health menambah engine discovery tetapi tidak membuktikan setiap konversi berhasil. Tidak ada mail service di Compose. SMTP dasar dan local outbox dijelaskan pada security/README.

PDF-to-image serta thumbnails memakai `services/pdf_rendering.py` berbasis PyMuPDF tanpa external Poppler. Rendering per halaman mengikuti pixel budget. Native rendering dan pdf2docx menggunakan thread lock bersama. Office-to-PDF memakai LibreOffice; Windows mendeteksi `C:\Program Files\LibreOffice\program`. Next.js rewrite memberi waktu 330 detik untuk Guest processing sinkron. `JOB_TIMEOUT_SECONDS=300` membatasi engine/wrapper terkait; pipeline Guest tidak memiliki satu timeout global untuk seluruh konversi berurutan, sehingga durasi total dapat melebihi proxy timeout. Ghostscript/pngquant merupakan optional optimizers dengan Python fallbacks.

Fidelity checks mencakup password PDF tanpa whitespace trimming, watermark opacity, preservasi teks Word yang dihasilkan, EXIF orientation, dan transparent backgrounds. Office compression mempertahankan format/animasi yang tidak dioptimalkan. Image-to-PDF membatasi aggregate pixels. Batch conversion/merge privat membatasi total upload dan menghapus staged files saat request/commit gagal. Insert mode menerima tepat dua input; posisi invalid gagal tanpa clamping; output merge mengikuti combined page limit. Missing input menggagalkan keseluruhan merge. Preview Office gagal menampilkan error, bukan page count buatan.

| Resource | Tanggung jawab |
| --- | --- |
| `app/api/auth.py` | Email/password, CSRF, refresh rotation, verifikasi/reset lokal, profil/onboarding, logout-all |
| `auth_sessions` | Hash refresh token, absolute expiry, Remember me, revoked timestamp; JWT membawa session ID dan account token version; rotation mengunci akun/sesi dan replay mencabut seluruh sesi |
| `auth_action_tokens` | Hash token verifikasi/reset sekali pakai dengan expiry 30 menit |
| `admin_audit` | Metadata perubahan status akun dan sesi (event kuota lama tetap terbaca) tanpa content-download bypass |
| `dev_mail.py` | Email viewer loopback port 8025; terpisah dari login Google, tanpa Brevo |

Migrations 006–012 menambah resource tanpa menghapus dokumen lama. Halaman akun mencakup `/register`, `/auth/[action]`, `/pengaturan`, dan `/administration`. Kalender, tugas/event, Dokumen Saya dan folder dihapus pada migration 022.

## Otorisasi dokumen

`services/document_policy.py` menyediakan DocumentAction, document_scope, dan require_document untuk lists/search, detail, download/preview, mutation, dan status job. Admin tidak melewati ownership. Account-before-document locks melindungi mutation dan penghapusan berkas. Batch download menyaring foreign records; batch delete memvalidasi semua owner sebelum menghapus berkas. Penghapusan filesystem tetap tidak dapat di-rollback bersama database. Membership/sharing roles belum diimplementasikan.

Cookie/Bearer tokens menghasilkan account-based rate-limit identity; token invalid/absent memakai IP. Guest memakai IP limit, menolak slot sibuk, dan tidak membuat history. Session revocation diperiksa sebelum document policy.

## Implementasi aktivitas dokumen

Migration `011_document_audit` mendaftarkan `models/document_audit.py`. `services/document_audit.py` menulis allowlisted metadata dalam transaksi mutation. Queued events melekat pada result creation lima tools; shared job transitions mencatat start/success/failure, recovery mencatat PROCESS_INTERRUPTED, dan engine failure PROCESS_FAILED tanpa raw exception. Rename dan penghapusan berkas dicatat; no-op rename tidak menambah event. Event lama upload/folder move/save/QUOTA_EXCEEDED tetap terbaca. File deletion mempertahankan Document dan audit.

`GET /api/documents/{doc_id}/activity?page=1&limit=25` menerapkan document policy, lalu menyaring owner/document ID. Pagination stabil berdasarkan timestamp dan ID, maksimum page size 100. Respons berisi id, document_id, actor_id (null untuk system), action, outcome, code, dan created_at. Tidak ada write/edit API, Admin bypass, atau historical backfill. Event proses berada pada hasil, bukan sumber. Tidak ada panel UI aktivitas sejak detail dokumen dihapus.

Batas cakupan: denied/invalid requests, read/download, dan seluruh infrastructure failures tidak dicakup jurnal ini. Ini bukan external compliance log yang tamper-proof. File deletion dan database commit tetap operasi fisik terpisah.

## AI Summary (dihapus)

Fitur AI Summary dihapus pada 2 Desember 2026 sesuai [FR-10](PRD.md#fr-10--ai-summary-dihapus). Router `ai_summary`, model, service `app/services/ai_summary`, setting `AI_*`/`GEMINI_API_KEY`, dependency `google-genai`, launcher `local_ai_test.py`/`local_ai_live.py`, panel/client frontend serta mode build `.next-ai-test` tidak lagi tersedia. Admission job hanya menghitung row `Job`; jalur delete tidak lagi memiliki guard/purge AI.

Migration `020_ai_summary` dipertahankan sebagai histori karena sudah diterapkan pada database lokal. Migration `021_remove_ai_summary` menghapus enam tabel AI (`document_summaries`, `document_ai_analyses`, `ai_usage_days`, `ai_analysis_requests`, `ai_usage_reservations`, `ai_provider_dispatches`) beserta isinya. Downgrade 021 membuat ulang struktur tabel kosong melalui definisi 020; data yang terhapus tidak dipulihkan. Batas `MAX_WORKSPACE_PDF_PAGES` (default 150) tetap menjadi bagian upload workspace.

## Kalender dan penyimpanan dokumen (dihapus)

Kalender/tugas/event dan penyimpanan dokumen dihapus pada 2 Desember 2026 sesuai [FR-04](PRD.md#fr-04--penyimpanan-dokumen-dihapus) dan [FR-05](PRD.md#fr-05--tugas-event-kalender-dan-pengingat-dihapus). Router `app/api/workspace.py`, model `app/models/workspace.py` (`Folder`, `AgendaCategory`, `WorkspaceItem`), service `storage_usage.py`, save/reconcile pada `document_storage.py`, resolver sumber tersimpan pada `tool_sources.py`, `POST /api/documents/{id}/save`, setting `MAX_WORKSPACE_PDF_PAGES` serta pengaturan kuota Admin tidak lagi tersedia. Frontend menghapus `/dokumen`, `/dokumen/[id]`, `/kalender`, `/tugas`, komponen `components/workspace/*` selain Dashboard, `PdfPageWorkspace`, client `lib/api/workspace*`, helper planner dan `availableDocumentTools`; `ToolStorage` diganti `ToolResultAvailability` yang hanya menampilkan masa berlaku hasil sementara. Dashboard tidak lagi memanggil API ringkasan.

Migration `022_remove_storage_calendar` mengubah dokumen `is_saved=true` menjadi hasil kedaluwarsa (`expires_at` lampau; cleanup startup menghapus berkas dan menandai `storage_notice=expired`), lalu menghapus tabel `workspace_items`, `agenda_categories`, `folders`, kolom `documents.folder_id`, `is_saved`, `save_requested`, `stored_size_bytes` dan `users.storage_quota_mb`. Dokumen `feature="upload"` dari upload workspace tetap sebagai row historis tetapi dikeluarkan dari daftar/counts riwayat. Downgrade membuat ulang struktur kosong dengan default lama; data yang terhapus tidak dipulihkan. Migration historis 007/009/010/017 tidak ditulis ulang.

## Nilai akun MVP (FR-11)

- **Sumber hasil.** `app/api/tool_sources.py` menerima `source_result_id` (UUID, opsional) bersama upload. Resolver mengunci akun lalu dokumen pemilik (`require_document` aksi `PROCESS`/`PREVIEW`), mensyaratkan `download_available` (status done, berkas ada, belum kedaluwarsa) dan menyalin output ke `SpooledTemporaryFile` (threshold 1 MB) dengan nama tampilan + ekstensi output. Snapshot ditutup setelah request. Validasi ekstensi/ukuran/halaman tool tetap berjalan pada snapshot; PPTX kompresi memakai batas 200 MB. Sumber tidak diubah. Hanya satu sumber per request; Guest tidak memakai resolver ini.
- **Preset.** Migration `023_tool_presets` membuat `tool_presets` (`id`, `user_id` FK CASCADE, `tool` CHECK `watermark`, `name` VARCHAR(50), `settings` JSONB, `created_at`), unique index `(user_id, tool, lower(name))`. Router `app/api/presets.py`: `GET /api/presets?tool=watermark`, `POST /api/presets` (schema strict: name, tool, settings{text, opacity, angle, color_hex}), `DELETE /api/presets/{id}`; owner-only, CSRF via cookie session, maksimum 10 per akun/tool (409 bila penuh atau nama duplikat).
- **Kompres banyak berkas.** Frontend `components/tools/BatchCompress.tsx` mengirim `POST /api/compressor/process` per berkas secara berurutan, membaca status lewat `GET /api/jobs/{id}` dengan backoff, dan memakai `POST /api/documents/batch-download` untuk ZIP. Tidak ada endpoint backend baru.
- **Ajakan Guest.** `GuestAccountInvite` dirender pada panel hasil Guest hanya bila AuthContext tidak memiliki user; tautan ke `/register` dan `/login`.

## Cakupan tests dan batas verifikasi

| Area | Lokasi tests yang tersedia |
| --- | --- |
| Auth, cookie, profil, workspace, roles | `test_auth_config.py`, `test_auth_refresh_hint.py`, `test_cookie_workspace.py`, `test_rbac.py`, `test_auth_lifecycle.py`, `test_google_auth.py` |
| API, input dan engine dokumen | `test_api_and_core.py`, `test_endpoint_contracts.py`, `test_all_features_e2e.py`, `test_deep_verification.py`, `test_document_fidelity.py`, `test_cross_feature_recovery.py` |
| Guest, jobs, recovery, kapasitas | `test_guest_tools.py`, `test_document_jobs.py`, `test_job_recovery.py`, `test_job_admission.py`, `test_engine_workers.py` |
| Ownership, activity | `test_document_policy.py`, `test_document_audit.py` |
| PPTX dan ranges | `test_pptx_balanced.py`, `test_pptx_preservation.py`, `test_pptx_upload_limits.py`, `test_page_ranges.py` |
| Frontend helpers dan transport | `tests/api-client.test.cjs`, `guest-api`, `login-path`, `tools`, `upload-request`, `file-validation`, `page-selection`, `google-auth`, `process-recovery` |

Lokasi backend pada tabel relatif terhadap `smartdoc-backend/tests`; frontend relatif terhadap `smartdoc-frontend`. Frontend tests memakai Node test runner, bukan browser component tests. Runner backend membuat disposable PostgreSQL/storage dan menjalankan migrations; sejumlah fixtures menggunakan ASGITransport tanpa otomatis menjalankan lifespan. Cakupan startup harus dibaca dari test yang secara eksplisit mengujinya.

Bukti milestone Google login lokal pada 6 November 2026: full suite 341 lulus, termasuk 68 cases Google (RSA signature/claims, provider exchange sintetis, state/PKCE/nonce, replay/concurrency, linking dan session policy). Migration 011 ke 012/downgrade terkontrol diuji pada database tambahan disposable dengan akun/password sintetis yang dipertahankan; downgrade Google-only ditolak. Frontend: 39 tests, typecheck, targeted ESLint auth dan production build lulus. Browser production Edge memakai provider/API sintetis pada 1440/320px untuk tombol Google langsung, busy/Back/cancel/error, password/konfirmasi onboarding, linking/profil, pengecualian Admin serta password login regression. Google interaktif nyata, deployment Vercel, E2E backend seluruh fitur, screen reader audit penuh dan release checks lain tetap belum dinyatakan selesai. Bukti milestone sebelumnya serta keterbatasannya dipertahankan pada task.

Kontrak yang masih perlu diperbaiki: response models/contracts di luar cakupan tools tahap 2 belum menyeluruh; deadline global pipeline Guest tetap mengikuti T-065. Error owner, timestamp UTC, has_password watermark, agregat history dan cleanup staging ditangani pada tahap 2. Bukti serta batas verifikasi di [task.md](task.md).

Hasil milestone tahap 2: full backend suite 369 lulus (termasuk 28 cases baru), frontend 46 tests/typecheck/build lulus, lint tanpa error dengan 12 warnings gambar yang sudah ada. Browser production menguji pemulihan lima tools pada 1440/320px, failed job/reprocess eksplisit, submit tidak pasti, saved-source, Guest, dan respons history yang datang terlambat. Delapan pemeriksaan tambahan Office/PDF-to-DOCX memakai engine asli dan data sintetis; bukan benchmark kapasitas atau bukti seluruh layout dokumen. Detail pemeriksaan ada pada task terkait.

### Hard delete riwayat dokumen

DELETE /api/documents/{id}/permanent dan POST /api/documents/batch-permanent-delete (BatchRequest ids max100) memvalidasi semua owner/status dengan account-before-document locks. Tolak status dokumen/job pending/processing sebelum unlink. Gunakan remove_files, hapus DocumentAudit dan Job lalu Document dalam satu commit DB. File fisik tidak bisa dirollback; failure mengikuti batas remove_files, tanpa sukses palsu. Riwayat UI single/batch memakai endpoint permanent dan memperbarui total/page yang valid. Handler guard bersama mencegah submit lintas single/batch bersamaan. Endpoint delete lama tetap mempertahankan metadata.

### Tools halaman PDF privat

Halaman workspace `/organizer` dan `/page-numbers` mengikuti layout autentikasi User. POST `/api/organizer/info` dan `/api/page_numbers/info` menerima input PDF tunggal melalui resolver tool_inputs (upload); preview sementara dibersihkan setelah baca. POST `/api/organizer/process` menerima page_order/page_rotations JSON permutation lengkap, POST `/api/page_numbers/process` menerima number_start 1..999999 dan number_position enam posisi. Endpoint privat memakai get_current_user/CSRF, rate limit dan job admission bersama. Validasi sebelum metadata dibuat; response 202 job_id/document_id, worker memakai engine halaman Guest bersama, semaphore/timeout/start/complete/fail dan staging cleanup. Hasil Document baru feature organizer/page_numbers; TTL/audit/recovery/hard delete dan agregat workspace memakai lifecycle bersama. Riwayat/counts dan Admin filter/label mengenali fitur baru tanpa schema tambahan.

### Agregat analitik anonim

Migration 018_analytics membuat analytics_daily PK(day,metric,feature,channel) dengan count bigint nonnegative, analytics_coverage singleton started_at, serta Job.analytics_finalized boolean. Tidak ada user/document/job ID, nama, email, path, token atau isi file di agregat. Backfill SQL dari record tersisa sekali saat migrasi; terminal jobs ditandai finalized. Session before_flush listener mengubah counter via atomic PostgreSQL UPSERT dalam transaksi yang sama dengan new Job/User/Ticket atau transisi terminal/status Ticket; marker Job mencegah hitung hasil ulang. Semua proses workspace dibucket menurut created_at job, Guest menurut awal percobaan engine. Registry metric/feature/channel allowlist. Counter tidak memiliki FK/cascade dan tidak dikurangi ketika data dihapus. Guest menulis total/outcome dalam transaksi terpisah sesudah engine, best effort dengan log kode generik tanpa payload; preview/validation tidak dicatat. GET /api/admin/analytics?days=7|30|90&channel=all|workspace|guest memerlukan require_admin, merangkum rentang UTC terbatas, zero-fill series, breakdown tools, total registrasi/tiket dan current resource/status counts, coverage. Endpoint overview lama tetap kompatibel berbasis record; Dashboard baru memakai analytics sebagai sumber historis.
