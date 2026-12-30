# SmartDoc

Aplikasi pengolahan dokumen berbasis web yang berfokus pada document tools publik dan tools akun dengan riwayat hasil sementara. Development menggunakan Next.js/React/TypeScript, FastAPI, dan PostgreSQL.

Dokumentasi diperbarui pada 9 November 2026, termasuk perbaikan P1/P2 Admin: 62 route router API dan tiga root/health routes, 11 model tabel aktif, migrations 001–013, dan 33 page routes frontend. Suite backend lengkap terbaru mencatat 392 tests lulus; satu test tambahan migrasi legacy diperiksa terpisah. Frontend 50 tests, typecheck, lint tanpa error, dan production build lulus. Browser audit/filter desktop/mobile, framing, preview PDF dan regresi Google User diperiksa pada frontend production sementara dengan API/provider sintetis. Hasil dan batas pemeriksaan tercatat pada task. Migration 013 sudah diterapkan pada database lokal saat cutover P2; pengujian tetap memakai database/storage disposable.

## Membaca proyek

Mulai dari PRD untuk kebutuhan dan scope, lanjutkan ARCHITECTURE untuk database/API/alur pemrosesan, lalu baca DESIGN dan security sesuai perubahan. Gunakan task sebagai rencana pekerjaan dan catatan verifikasi. Workflow lengkap ada di [AGENTS.md](../AGENTS.md).

Komponen utama berada pada `smartdoc-frontend/app` dan `components`, sedangkan HTTP handlers backend berada di `smartdoc-backend/app/api`. Model ORM ada di `app/models`, migrations di `alembic/versions`, dan aturan bersama/engine ada di `app/core` serta `app/services`. Berkas aktual berada pada filesystem storage; PostgreSQL menyimpan metadata.

## Dokumentasi

Seluruh dokumentasi produk, development, dan rencana pekerjaan berada di folder `spec`:

| Dokumen | Tanggung jawab utama | Detail yang dirujuk ke dokumen lain |
| --- | --- | --- |
| [PRD](PRD.md) | Mengapa produk diperlukan, untuk siapa, kebutuhan, acceptance criteria, dan scope | Task implementasi, desain teknis, dan hasil tests |
| [task.md](task.md) | Pemecahan pekerjaan, milestone, dependensi, checklist, dan rujukan bukti selesai | Definisi scope dan laporan pengujian lengkap |
| [ARCHITECTURE](ARCHITECTURE.md) | Cara kerja sistem, kontrak API, data, otorisasi, lifecycle, dan keputusan teknis | Setup langkah demi langkah, design tokens, dan laporan tests |
| [DESIGN](DESIGN.md) | Pedoman UI/UX, typography, warna, spacing, states, dan referensi visual | Logika backend dan status task |
| [README](README.md) | Pintu masuk proyek, indeks dokumen, setup, konfigurasi, dan perintah operasional | Requirement lengkap dan rincian modul |
| [security.md](security.md) | Kontrol keamanan, batas kepercayaan, privacy, dan persyaratan deployment | Status task dan laporan hasil tests |

### Aturan pemeliharaan dokumen

Setiap detail memiliki dokumen acuan sesuai tabel. Ringkasan singkat boleh muncul di dokumen lain dengan tautan ke acuan; perubahan scope dimulai di PRD, diikuti task dan dokumen teknis yang terdampak. Kontrol keamanan dijelaskan di security.md; status pekerjaan dan catatan verifikasi singkat berada di task.md. Jika kebutuhan dan implementasi berbeda, catat gap sebagai pekerjaan; jangan mengubah requirement hanya agar terlihat selesai.

Temuan keamanan ditindaklanjuti sebagai task dengan kriteria verifikasi; security.md tetap berfokus pada kontrol dan kebijakan keamanan. Pedoman SmartDoc dan contoh referensi visual dibedakan di DESIGN.

[AGENTS.md](../AGENTS.md) pada root menjadi satu acuan instruksi agent untuk seluruh proyek, termasuk workflow spec-driven dan aturan Next.js. `smartdoc-frontend/CLAUDE.md` hanya merujuk ke `../AGENTS.md`. Pembuatan AGENTS otomatis pada frontend dinonaktifkan melalui `agentRules: false` agar aturan tidak terduplikasi. Instruksi agent bukan spesifikasi produk atau daftar pekerjaan. Dokumentasi memakai bahasa Indonesia dengan istilah teknis tetap Inggris.

## Fitur

- **Converter:** Office (.docx/.xlsx/.pptx) dan gambar menjadi PDF; PDF menjadi DOCX/JPG/PNG. Banyak input hanya untuk gambar menjadi PDF.
- **Compressor:** PDF, gambar, dan Office. PPTX memakai mode Seimbang dengan batas 100 MB untuk akun (Guest 25 MB); resolusi/transparansi gambar dipertahankan, tetapi warna/detail dapat berubah. Slide, teks, catatan, relasi, chart, font, dan objek tetap dipertahankan dan diverifikasi.
- **Splitter:** ekstraksi page ranges, fixed chunks, atau ZIP berisi setiap halaman.
- **Merger:** penggabungan input yang didukung menjadi PDF serta penyisipan di awal, akhir, atau setelah halaman tertentu.
- **Watermark dan password:** pengaturan teks, rotasi, opacity, ukuran font, warna, serta enkripsi PDF.
- **Atur halaman PDF (Guest):** susun ulang halaman serta putar satu/semua halaman tanpa menghapus halaman sumber, pada `/atur-halaman`.
- **Nomor halaman (Guest):** nomor berurutan dengan nomor awal dan enam pilihan posisi, pada `/nomor-halaman`.
- **Akun User:** tools privat dengan proses di latar belakang, Riwayat Dokumen (unduh ulang, rename, hapus) selama masa berlaku hasil sementara, dan Pusat Bantuan. Penyimpanan dokumen/folder, kuota dan kalender dihapus pada 2 Desember 2026.
- **Administrasi:** pengelolaan status/sesi akun, process monitoring, health, read-only settings, dan audit tanpa akses isi dokumen pengguna.

Guest memakai tools tanpa akun dan menerima download langsung tanpa history database. User memiliki tools akun dan riwayat hasil sementara. Admin memiliki console terpisah; role Admin tidak melewati ownership policy dokumen/agenda.

## Struktur proyek

```text
smartdoc/
  spec/                       # Spesifikasi, task, arsitektur, desain, dan keamanan
    PRD.md
    task.md
    ARCHITECTURE.md
    DESIGN.md
    security.md
    README.md
    audit/reproduce_backend.py # Helper reproduksi historis; bukan suite test aktif
  smartdoc-frontend/           # Next.js App Router dan TypeScript
    app/ components/ hooks/ lib/
  smartdoc-backend/            # FastAPI, SQLAlchemy, dan Alembic
    app/ alembic/ tests/
    dev_mail.py
    run_tests.py
    requirements.txt
    requirements-dev.txt
  storage/                    # Storage lokal/shared volume sesuai konfigurasi
  docker-compose.yml
  .env.example
  AGENTS.md                   # Workflow spec-driven untuk seluruh repository
```

## Menjalankan secara lokal

Path dan perintah di bawah merujuk ke root repository atau working directory yang disebutkan, bukan direktori dokumen ini. Gunakan `127.0.0.1` secara konsisten pada browser agar sesi cookie tidak terpisah dari `localhost`. Panduan native berikut memakai frontend port 3001 dan backend port 8001.

| Layanan | Alamat lokal |
| --- | --- |
| Frontend | http://127.0.0.1:3001 |
| Backend | http://127.0.0.1:8001 |
| API reference | http://127.0.0.1:8001/docs |
| Email inbox development | http://127.0.0.1:8025 |
| PostgreSQL | Gunakan host/port pada `smartdoc-backend/.env`; konfigurasi contoh lokal memakai `localhost:5433` dan database `smartdoc_db` |

### 1. Database dan environment

Pastikan PostgreSQL lokal/container yang dipakai aplikasi sudah berjalan. Database dapat diperiksa melalui DBeaver, pgAdmin, atau `psql` menggunakan credentials dari konfigurasi lokal. Port 8025 merupakan email viewer, bukan database viewer. Jangan menyalin credentials ke chat atau Git.

Salin contoh environment jika file lokal belum tersedia. Pertahankan konfigurasi yang sudah digunakan apabila file tersebut sudah ada:

```powershell
if (-not (Test-Path smartdoc-backend/.env)) { Copy-Item smartdoc-backend/.env.example smartdoc-backend/.env }
if (-not (Test-Path smartdoc-frontend/.env.local)) { Copy-Item smartdoc-frontend/.env.example smartdoc-frontend/.env.local }
```

Atur `DATABASE_URL` backend sesuai PostgreSQL yang dipakai. Gunakan `FRONTEND_URL=http://127.0.0.1:3001` dan pastikan CORS mengizinkan origin lokal tersebut. Frontend memakai `API_INTERNAL_URL=http://127.0.0.1:8001`.

Backend selalu membaca `smartdoc-backend/.env` secara eksplisit; process environment memiliki prioritas lebih tinggi. File `.env` root merupakan konfigurasi Docker Compose yang terpisah. JWT/database/mail secrets hanya berada di backend, bukan environment publik frontend.

### 2. Backend

Gunakan `.venv-secure` yang dibuat bersih dan diinstal dari manifest. Environment `.venv` lama tidak menjadi runtime yang direkomendasikan; jangan mengubah/menghapus environment yang masih dipakai proses berjalan. Jalankan `python -m pip check`, periksa kesesuaian versi manifest serta advisory scan, lalu regression tests pada database/storage disposable sebelum mengganti layanan. Hasil cutover dan keterbatasan dicatat pada T-119/T-125.

`requirements-bootstrap.txt` menetapkan versi pip/setuptools dan parser manifest packaging untuk setup native serta kedua tahap Docker. `requirements-dev.txt` menyertakan bootstrap, runtime dan alat verifikasi. Pin pypdf mengikuti patch keamanan; PyMuPDF 2.1 dipilih untuk memperbaiki inisialisasi layout saat import pada spawned workers. Hasil scan dan batas verifikasi tetap di task, bukan diasumsikan dari nomor versi.

Jalankan dari `smartdoc-backend`. Buat virtual environment apabila belum tersedia:

```powershell
if (-not (Test-Path .venv-secure/Scripts/python.exe)) { python -m venv .venv-secure }
.\.venv-secure\Scripts\python.exe -m pip install -r requirements-bootstrap.txt
.\.venv-secure\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv-secure\Scripts\python.exe -m pip check
.\.venv-secure\Scripts\python.exe verify_environment.py --include-dev
.\.venv-secure\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-proxy-headers
```

Pada Linux/macOS, executable virtual environment berada di `.venv-secure/bin/python`. Docker backend memakai Python 3.11; frontend memakai Node 24. Gunakan versi dependency dari manifest/lockfile repository. LibreOffice merupakan engine utama Office-to-PDF; DOCX memiliki fallback docx2pdf yang bergantung pada aplikasi Office pada host yang mendukungnya. PyMuPDF menyediakan PDF rendering tanpa external Poppler. Ghostscript/pngquant merupakan optional optimizers dengan Python fallbacks.

Jalankan satu backend process per database (`--workers 1`). Backend memegang PostgreSQL advisory lock sepanjang lifespan; instance kedua ditolak agar recovery tidak mengganggu pekerjaan aktif. Startup menjalankan Alembic migrations dan menandai job terputus sebagai gagal. Saved documents dipertahankan; working files sementara mengikuti TTL. Hentikan backend lama sebelum berganti antara native dan Docker pada database yang sama.

### 3. Email lokal

Pada terminal terpisah dari `smartdoc-backend`:

```powershell
.\.venv-secure\Scripts\python.exe dev_mail.py
```

`MAIL_TRANSPORT=local` merupakan default development. Email verifikasi/reset disimpan dalam direktori `.local-mail` yang diabaikan Git dan dibuka melalui loopback port 8025. Email tidak dikirim ke layanan eksternal. Local delivery ditolak di luar `APP_ENV=development`.

Lokasi outbox adalah `.local-mail` pada parent dari storage root yang sudah di-resolve; default native menempatkannya di direktori backend. Opsi `MAIL_TRANSPORT=smtp` memakai `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY` (`none`/`starttls`/`ssl`), `SMTP_USERNAME`, `SMTP_PASSWORD` dan `MAIL_FROM`. Kredensial hanya dikirim melalui koneksi terenkripsi dan production wajib terenkripsi (T-191). Production memakai Brevo: host `smtp-relay.brevo.com`, port `587`, `SMTP_SECURITY=starttls`, login SMTP Brevo dan SMTP key sebagai password, pengirim `SmartDoc <no-reply@iyaddhh.tech>`. Compose tidak menyediakan mail service; konfigurasi email perlu disiapkan terpisah sebelum registrasi/verifikasi melalui container. Ketentuan deployment ada di [security.md](security.md).

### 4. Frontend

Jalankan dari `smartdoc-frontend`:

```powershell
npm.cmd ci
npm.cmd run dev -- --hostname 127.0.0.1 --port 3001
```

Next.js rewrite meneruskan `/api/*` ke backend. Guest processing memiliki proxy timeout 330 detik, dengan batas request 102 MB untuk PPTX 100 MB. Browser authentication memakai HttpOnly cookies, session-bound CSRF, dan refresh rotation melalui shared transport.

Frontend mengirim header browser baseline; backend juga mengirim header API agar tetap berlaku setelah rewrite. `SECURITY_HEADERS_HTTPS=false` untuk HTTP lokal. Pada deployment HTTPS yang telah diverifikasi, set `SECURITY_HEADERS_HTTPS=true` **sebelum build frontend** untuk mengaktifkan HSTS halaman; reverse proxy harus menjaga header HTTPS/API yang sesuai. Jangan mengaktifkannya untuk local HTTP. Kontrak CSP/preview serta batas verifikasi production ada di [security.md](security.md). Override minimatch 11.0.1 hanya berlaku pada dependency typescript-estree; upstream 8.72.1 masih memakai versi terdampak. Pertahankan override sampai upstream sudah diperiksa dan `npm audit` serta lint/build lulus tanpa override.

Uji ingress lokal sebelumnya memakai file sintetis tepat 209.715.200 byte (batas lama 200 MB) melalui Next.js ke backend; sejak T-188 batasnya 104.857.600 byte (100 MB) dan uji ingress jaringan pada batas baru belum diulang. Startup menolak `MAX_REQUEST_SIZE_MB` yang tidak mencakup batas file/batch ditambah margin multipart 2 MB. Pengaturan Next.js adalah konfigurasi lokal/self-hosted; hosting target tetap perlu diuji. [Vercel Functions](https://vercel.com/docs/functions/limitations#request-body-size) membatasi payload 4,5 MB bila request melewati Function; external rewrites memakai jalur reverse proxy tersendiri. Pada deployment proyek ini request 100 MiB melalui external rewrite telah mencapai backend; hasil dan batasnya ada di [Deployment production](#deployment-production-azure-vm--vercel).

Fallback `API_INTERNAL_URL` pada source adalah port 8000; panduan native ini memakai 8001 sehingga environment harus diatur eksplisit. Target rewrite Docker diberikan saat build, sehingga perubahan target container memerlukan build ulang frontend.

### 5. Akun dan pemeriksaan alur

Registrasi melalui `/register`, masukkan email dan password yang sama pada konfirmasi, lalu setujui local testing terms. Buka link pada email inbox lokal untuk verifikasi, selesaikan onboarding display name/timezone, kemudian masuk ke workspace. Reset password tersedia melalui `/auth/forgot-password`; link dikirim ke inbox yang sama.

Akun dibuat secara eksplisit, tanpa dummy account atau admin otomatis. Provisioning CLI dari backend:

```powershell
.\.venv-secure\Scripts\python.exe seed_user.py --username NAME --email EMAIL --role admin
```

Password diminta tanpa ditampilkan. Login User berada di `/login` dan Admin di `/admin/login`; reset password dan logout dengan bukti refresh yang belum expired mencabut seluruh sesi akun. Role/status diperiksa oleh backend, bukan hanya navigasi frontend.

JWT cookie dan Bearer wajib terikat ke session database serta memakai issuer/audience/type yang ditentukan server. JWT sessionless lama ditolak. Browser yang masih mempunyai refresh token valid dapat memperoleh access token baru melalui shared refresh transport. Tidak ada penerbitan service token tanpa sesi. Logout membedakan `scope=account` (revocation committed) dan `scope=browser` (cookie dibersihkan tanpa klaim pencabutan perangkat lain). CLI `--update` mencabut refresh maupun access sessions lama.

Untuk production, `AUTH_COOKIE_SECURE=true` wajib dan backend menolak startup bila flag ini false. Gunakan HTTPS, FRONTEND_URL dan origin allowlist yang sesuai. Deployment browser/reverse proxy serta delivery email tetap membutuhkan release checks tersendiri.

### 6. Login Google lokal (opsional)

Google login memakai backend auth yang sama dengan email/password. Isi tiga variables pada `smartdoc-backend/.env` (jangan commit atau kirim secret ke chat):

```dotenv
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://127.0.0.1:3001/api/auth/google/callback
```

Google aktif hanya saat ketiganya lengkap, `APP_ENV=development`, `FRONTEND_URL` memakai loopback (`127.0.0.1` atau `localhost`), dan `AUTH_COOKIE_SAME_SITE=lax`. Callback wajib sama origin dengan FRONTEND_URL dan path di atas; tanpa query/fragment. Jangan mencampur hostname. Pada Google Auth Platform, buat OAuth client **Web application** dan daftarkan redirect URI persis; tambahkan akun Google penguji pada Audience bila project memakai Testing. Scope cukup `openid email profile`. Tidak memerlukan Google Drive/Gmail API atau Google refresh token untuk login.

Tombolnya disembunyikan sejak T-211; ubah `showGoogle` menjadi `true` pada `smartdoc-frontend/lib/google-auth.ts` untuk mencobanya. Jalankan backend/frontend sesuai panduan di atas. Startup backend menerapkan migration 012 tanpa menghapus akun lama. Di `/login` atau `/register`, klik **Lanjutkan dengan Google** secara langsung. Bagian Google tidak mempunyai checkbox persetujuan atau Remember me tambahan; sesi memakai durasi standar (default 7 hari). Akun baru masuk onboarding untuk mengisi nama, zona waktu serta membuat dan mengonfirmasi password SmartDoc. Sesudah disimpan, alamat email Google yang sama dapat dipakai pada login email/password atau tetap login Google. Password Google tidak diminta atau disimpan. Akun yang telah onboarding menuju dashboard. Untuk email akun lama yang belum ditautkan, login dengan metode lama, buka `/pengaturan`, lalu **Hubungkan Google** memakai email yang sama. Password/dokumen/kuota lama dipertahankan. Pemulihan password memakai **Lupa password** dan inbox development. Google Admin login serta unlink belum tersedia.

`GET /api/auth/google/config` hanya mengembalikan `enabled`, tanpa credentials. Bila pilihan Google belum muncul, periksa konfigurasi dan restart backend. Jika provider membatalkan/gagal atau callback expired/sudah dipakai, mulai ulang dari tombol; jangan menyalin code/state/token ke chat. Pastikan callback yang dipakai terdaftar di Google; `redirect_uri_mismatch` menunjukkan alamat tidak persis sama. Callback query tidak dicatat oleh access logger lokal aplikasi. Asset `public/google-g.png` berasal dari [logo Google resmi](https://developers.google.com/identity/branding-guidelines).

Milestone ini untuk lokal. Vercel dan backend publik sudah dikonfigurasi ([Deployment production](#deployment-production-azure-vm--vercel)), tetapi login Google pada deployment, consent production dan redirect URI production belum dikonfigurasi atau diverifikasi; konfigurasi saat ini menonaktifkan Google di luar development/loopback. Pengujian otomatis menggunakan Google/API sintetis dan database/storage disposable; login Google sungguhan perlu dicoba manual dengan akun penguji.

## Menjalankan melalui Docker Compose

Untuk rencana VPS 2 vCPU/2 GB dengan frontend SmartDoc di Vercel, gunakan override `docker-compose.vps.yml` bersama berkas utama dan jalankan hanya `backend db`. Budget awal: backend 1.024 MiB/1,5 CPU, database 256 MiB/0,25 CPU; frontend lokal hanya tersedia lewat profile `local-frontend` dengan 256 MiB/0,25 CPU. Sisanya diperlukan OS/proxy/portofolio. Profil ini memakai satu execution slot, satu job aktif per akun dan tiga global. Ini batas awal untuk pengujian, bukan jaminan semua file atau sejumlah pengguna dapat ditangani. Build sebaiknya dilakukan pada mesin/CI yang mempunyai resource memadai; kapasitas dan dukungan PPTX besar diuji pada host tujuan.

Validasi tanpa menyalakan layanan: `docker compose -f docker-compose.yml -f docker-compose.vps.yml config --quiet`. Menjalankan profil tersebut membutuhkan konfigurasi production tersendiri dan tidak dilakukan otomatis oleh agent.

Perawatan lokal: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/maintain-dev-artifacts.ps1` hanya melaporkan artefak yang dikenali. `ExecutionPolicy Bypass` berlaku untuk proses tersebut, tanpa mengubah policy Windows permanen. Tambahkan `-Apply` untuk membersihkan profil browser test dan cache `.next/cache`/`.next/dev` ketika tidak ada frontend/browser test aktif; `-OlderThanDays` membatasi umur (default 2 hari, berdasarkan perubahan terbaru di seluruh target). Pemeriksaan proses memerlukan akses CIM; bila akses ditolak, cleanup berhenti. Source, bukti hasil/screenshot, `.env`, database dan storage tidak menjadi target. Build production `.next` tetap dipertahankan. Detail batas path di [security.md](security.md#penyimpanan-retensi-dan-log).

Siapkan `.env` root dari `.env.example` bila belum tersedia, isi PostgreSQL password dan konfigurasi yang diperlukan, lalu jalankan:

```powershell
docker compose up -d --build
```

Compose menyediakan frontend `http://localhost:3000`, backend `http://localhost:8000`, API reference `http://localhost:8000/docs`, serta PostgreSQL pada host port 5433. Backend di container mengakses database melalui service `db`; frontend memakai `API_INTERNAL_URL=http://backend:8000` saat build. Jangan menjalankan backend native dan Docker bersamaan pada database yang sama.

Sesuaikan `FRONTEND_URL` pada `.env` root dengan origin browser, misalnya `http://localhost:3000`, dan masukkan origin yang sama ke `CORS_ALLOWED_ORIGINS`. Contoh root masih mencantumkan FRONTEND_URL native 3001; menyalinnya tanpa penyesuaian dapat mengarahkan link email dan pemeriksaan origin ke alamat yang berbeda dari frontend Compose. Pilih satu hostname secara konsisten.

Port backend dan database dipublikasikan hanya ke loopback; frontend port 3000 tidak memiliki pembatasan loopback pada Compose. Backend memakai bind mount `./storage` dan `./logs`, database memakai named volume `postgres_data`. Healthcheck backend menggunakan `/ready` yang memeriksa query database, kemampuan menulis storage, dan minimum free disk. Backend Docker berjalan non-root dengan satu worker; frontend memakai standalone output sebagai user node.

## Deployment production (Azure VM + Vercel)

Deployment awal disiapkan 9 Desember 2026 (T-189). Frontend berjalan di Vercel, backend dan PostgreSQL berjalan di satu VM Azure memakai profil `docker-compose.vps.yml`. Browser hanya mengakses origin frontend; Next.js rewrite meneruskan `/api/*` ke backend publik melalui HTTPS.

| Komponen | Lokasi | Catatan |
| --- | --- | --- |
| Frontend | Vercel project `smartdoc`, Root Directory `smartdoc-frontend`, Production Branch `main` | Domain `smartdoc.iyaddhh.tech` (CNAME ke Vercel) dan `main-smartdoc.vercel.app` |
| Backend + database | VM Azure `smartdoc-vm` (East Asia, Standard B2als_v2: 2 vCPU/4 GiB, Ubuntu 24.04, Premium SSD 64 GiB) | `docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build backend db` dari `~/smartdoc` (branch `main`) |
| Reverse proxy + TLS | Caddy di host VM untuk `api.smartdoc.iyaddhh.tech` | Sertifikat Let's Encrypt otomatis; meneruskan ke backend loopback `127.0.0.1:8000` |
| DNS | name.com zona `iyaddhh.tech` | A `api.smartdoc` → IP statis VM; CNAME `smartdoc` → target yang ditampilkan Vercel |

Region dipilih dari policy subscription Azure for Students ("Allowed resource deployment regions"); Indonesia Central dan Southeast Asia ditolak policy pada subscription ini.

### Server

- Ubuntu diperbarui, swap 2 GB (`vm.swappiness=10`), `ufw` hanya membuka 22/80/443, dan `fail2ban` untuk SSH (5 gagal/10 menit → blokir 1 jam). Docker Engine dan Compose plugin dipasang dari repository resmi Docker.
- Network security group Azure membuka 80/443 untuk umum; aturan SSH dibatasi ke IP admin. Perbarui aturan tersebut bila IP admin berubah (misalnya `az network nsg rule update ... -n SSH --source-address-prefixes <IP>/32`).
- `~/smartdoc/.env` (izin 600, tidak di-commit) berisi `APP_ENV=production`, kredensial PostgreSQL, `JWT_ACCESS_SECRET`, `AUTH_COOKIE_SECURE=true`, `FRONTEND_URL`/`CORS_ALLOWED_ORIGINS=https://smartdoc.iyaddhh.tech` dan pengaturan email. Secret dibangkitkan acak di VM; jangan menyalin nilainya ke chat, dokumentasi atau Git.
- `storage/` dan `logs/` dimiliki uid 1001 (user container). Budget alert Azure `smartdoc-monthly` mengirim peringatan biaya 50/80/100% dari batas bulanan; budget tidak mematikan VM.

Konfigurasi Caddy (`/etc/caddy/Caddyfile`). Batas body memakai satuan biner `MiB` agar sama dengan `MAX_REQUEST_SIZE_MB=102`; `102MB` pada Caddy berarti 10⁶ byte dan menolak upload 100 MiB.

```caddyfile
api.smartdoc.iyaddhh.tech {
	encode gzip
	request_body {
		max_size 102MiB
	}
	reverse_proxy 127.0.0.1:8000 {
		transport http {
			read_timeout 330s
			write_timeout 330s
		}
	}
	log {
		output file /var/log/caddy/smartdoc-api.log {
			roll_size 10MiB
			roll_keep 5
		}
	}
}
```

### Vercel

Environment Variables `API_INTERNAL_URL=https://api.smartdoc.iyaddhh.tech` dan `SECURITY_HEADERS_HTTPS=true` diisi terpisah untuk Production dan Preview. Keduanya dibaca saat build, sehingga perubahan memerlukan build baru (push commit atau Redeploy; Redeploy manual di dashboard meminta verifikasi identitas Vercel). Push ke `main` memicu deploy production; branch lain menjadi Preview.

### Alur branch

| Branch | Tujuan | Frontend | Backend |
| --- | --- | --- | --- |
| Lokal (laptop) | Mengubah dan menguji semua perubahan, termasuk backend, migration dan tests | `127.0.0.1:3001` | Backend lokal dan database lokal |
| `development` | Preview di internet sebelum rilis | Vercel Preview, alias tetap `dev-smartdoc.vercel.app` | Backend production `api.smartdoc.iyaddhh.tech` |
| `main` | Rilis final untuk pengguna | Vercel Production (`smartdoc.iyaddhh.tech`, `main-smartdoc.vercel.app`) | VM menjalankan `main` |

- Push harian hanya ke `development`. `main` diperbarui (merge `development` → `main`) hanya saat rilis, lalu VM menjalankan langkah [Memperbarui deployment](#memperbarui-deployment).
- Preview memakai backend dan database production. Akun atau dokumen uji yang dibuat dari preview masuk ke data production; gunakan data sintetis dan hapus setelah selesai. Perubahan backend di `development` belum aktif di preview sampai dirilis ke `main`, sehingga perubahan backend diuji di lokal.
- Backend menolak mutation dari origin yang tidak terdaftar. `CORS_ALLOWED_ORIGINS` di `.env` VM berisi `https://smartdoc.iyaddhh.tech`, `https://main-smartdoc.vercel.app` dan `https://dev-smartdoc.vercel.app`; URL preview per-commit lain (`smartdoc-<hash>-...vercel.app`) hanya untuk melihat halaman. Backend staging terpisah belum disediakan karena belum sepadan untuk proyek ini.

### Memperbarui deployment

1. Merge perubahan ke `main` dan push; Vercel membangun frontend otomatis.
2. Di VM: `cd ~/smartdoc && git pull && docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build backend db`. Startup backend menjalankan migration Alembic dan menandai job terputus sebagai gagal.
3. Periksa `https://api.smartdoc.iyaddhh.tech/ready` dan halaman frontend.

### Hasil verifikasi dan batas

- `/health` dan `/ready` publik membalas 200 (`env: production`); migration 001–023 diterapkan pada database baru. Melalui Vercel, halaman utama, `/konversi`, `/api/auth/csrf` dan `/api/auth/google/config` membalas 200 dari backend VM.
- Upload sintetis melalui Vercel external rewrite: kompresi Guest PPTX 20 MB selesai (HTTP 200, hasil terbuka); request 30, 60 dan 100 MiB mencapai backend (401 tanpa login). Request 103 MiB ditolak 413 oleh Caddy secara langsung, tetapi Vercel menampilkannya sebagai 502 `ROUTER_EXTERNAL_TARGET_CONNECTION_ERROR`; validasi frontend mencegah kasus ini pada alur normal.
- Belum diverifikasi: kompresi PPTX User 100 MB sampai selesai dengan akun login, beban/konkurensi pada VM, dan domain `smartdoc.iyaddhh.tech` sebelum CNAME aktif.
- Keterbatasan aktif: email production memakai Brevo sejak T-191 setelah SMTP key diisi di `.env` VM, login Google dibatasi development/loopback, dan rate limit memakai IP klien dari header Vercel/Caddy (T-190) yang dapat dipalsukan oleh pemanggil langsung `api.smartdoc` untuk menghindari batas per IP.

## Konfigurasi pemrosesan

| Variabel | Deskripsi | Default |
| --- | --- | --- |
| `APP_ENV` | Environment aplikasi | `development` |
| `DATABASE_URL` | PostgreSQL URL backend; ambil credentials dari environment lokal | Sesuai environment |
| `STORAGE_PATH` | Direktori storage | `./storage` |
| `MAX_FILE_SIZE_DOCUMENT_MB` / `MAX_FILE_SIZE_PDF_MB` | Batas Word/Excel dan PDF | `35` |
| `MAX_FILE_SIZE_PPTX_MB` | Batas PPTX | `100` |
| `MAX_REQUEST_SIZE_MB` | Batas request termasuk multipart | `102` |
| `MAX_PPTX_UNCOMPRESSED_MB` / `MAX_PPTX_ENTRY_MB` | Batas total/per-entry dekompresi PPTX | `512` / `200` |
| `MAX_PPTX_ENTRIES` | Batas komponen internal PPTX, bukan jumlah slide | `20000` |
| `MAX_PPTX_IMAGE_PIXELS` | Budget decode optimasi gambar PPTX; gambar lebih besar disalin utuh | `8000000` |
| `COMPRESSION_PPTX_MODE` | `balanced` untuk optimasi gambar; `lossless` untuk seluruh byte isi tetap sama | `balanced` |
| `COMPRESSION_IMAGE_QUALITY` / `COMPRESSION_IMAGE_DPI` | Target kualitas gambar dan DPI sesuai engine | `85` / `150` |
| `MAX_FILE_SIZE_IMAGE_MB` | Batas gambar | `12` |
| `MAX_TOTAL_UPLOAD_MB` | Total unggahan standar selain pengecualian kompresi PPTX | `35` |
| `GUEST_MAX_FILE_SIZE_DOCUMENT_MB` / `GUEST_MAX_FILE_SIZE_PDF_MB` | Batas Word/Excel dan PDF pada tools Guest | `10` / `10` |
| `GUEST_MAX_FILE_SIZE_IMAGE_MB` / `GUEST_MAX_FILE_SIZE_PPTX_MB` | Batas gambar dan PPTX (termasuk kompresi) pada tools Guest | `5` / `25` |
| `GUEST_MAX_TOTAL_UPLOAD_MB` | Total satu proses Guest selain kompresi PPTX | `10` |
| `USER_HISTORY_QUOTA_MB` | Kuota total hasil Riwayat Dokumen per akun User | `250` |
| `MAX_IMAGE_DIMENSION_PX` / `MAX_PDF_PAGES` | Batas sisi gambar dan halaman PDF pada tools | `10000` / `50` |
| `MAX_ACTIVE_JOBS_PER_USER` / `MAX_ACTIVE_JOBS_GLOBAL` | Maksimum job pending/processing | `2` / `12` |
| `EXECUTION_SLOTS` | Jumlah execution slots job; profil VPS memakai 1 | `3` |
| `MIN_FREE_DISK_MB` | Ambang free disk tambahan sebelum admission | `256` |
| `TEMP_FILE_TTL_HOURS` / `JOB_TIMEOUT_SECONDS` | TTL temporary files dan timeout job | `24` / `300` |
| `API_INTERNAL_URL` | URL backend untuk rewrite frontend | `http://127.0.0.1:8001` untuk native |
| `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` | Origin frontend dan allowlist CORS | Sesuai environment |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` | Credentials dan callback Google login lokal; ketiganya wajib lengkap bila dipakai | Kosong/disabled; secret hanya backend |
| `JWT_ACCESS_SECRET` | Secret backend; alias legacy `SECRET_KEY` masih diterima | Wajib diatur sesuai environment; jangan salin nilai lokal ke dokumentasi |
| `JWT_ACCESS_EXPIRES_IN` | Durasi access JWT | `15m` |
| `JWT_REFRESH_EXPIRES_IN` / `JWT_REFRESH_REMEMBER_ME_EXPIRES_IN` | Absolute expiry refresh session | `7d` / `30d` |
| `AUTH_COOKIE_SECURE` / `AUTH_COOKIE_SAME_SITE` / `AUTH_COOKIE_DOMAIN` | Kebijakan cookies | `false` / `lax` / kosong pada development |
| `TRUST_PROXY` | Baca header IP klien dari proxy tepercaya untuk rate limit dan throttle login (aktif di production) | `false` |
| `TRUSTED_PROXY_CIDRS` | Peer yang boleh mengirim header forwarding, dipisah koma | `127.0.0.1/32,::1/128,172.16.0.0/12` |
| `MAIL_TRANSPORT` / `MAIL_FROM` | Transport dan sender email | `local` / sender lokal sesuai contoh environment |
| `SMTP_HOST` / `SMTP_PORT` | Relay SMTP | `127.0.0.1` / `1025` |
| `SMTP_SECURITY` | `none`, `starttls` atau `ssl`; production tidak boleh `none` | `none` |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | Login relay SMTP; keduanya wajib bersama dan hanya dengan `starttls`/`ssl`. Password adalah secret backend | kosong |
| `MAX_UPLOAD_FILES` | Batas jumlah input | `50` |
| `MAX_TOTAL_IMAGE_PIXELS` | Aggregate pixel budget terkait rendering/konversi | `100000000` |
| `MAX_PDF_PAGE_EDGE_POINTS` | Maksimum sisi halaman PDF | `2400` |
| `MAX_OFFICE_UNCOMPRESSED_MB` / `MAX_OFFICE_ENTRY_MB` / `MAX_OFFICE_ENTRIES` | Batas Office selain PPTX | `128` / `32` / `2000` |
| `MAX_OFFICE_COMPRESSION_RATIO` | Rasio maksimum per ZIP entry Office termasuk PPTX | `200` |
| `API_RATE_LIMIT` / `PROCESS_RATE_LIMIT` / `PREVIEW_RATE_LIMIT` | Rate limits default, scope process, dan preview | `120/minute` / `10/minute` / `20/minute` |

Nilai MB dikonversi menggunakan `1024 * 1024` byte. Pengecualian PPTX 100 MB adalah untuk kompresi dan validasi per-file pada tools User; total batch tool lain tetap 35 MB. Tools Guest memakai variabel `GUEST_*` yang tidak boleh melebihi batas User ([FR-12](PRD.md#fr-12--batas-berkas-guestuser-dan-kuota-riwayat-mvp)). Frontend memakai batas statis dalam `lib/file-validation.ts`, sehingga mengubah environment backend tidak otomatis memperbarui batas UI. Tabel ini menunjukkan default source, bukan pembacaan secrets atau nilai `.env` lokal.

Hasil tools akun bersifat sementara dengan TTL (`TEMP_FILE_TTL_HOURS`); tidak ada penyimpanan permanen. Total hasil yang masih tersedia per akun dibatasi `USER_HISTORY_QUOTA_MB`; proses baru ditolak 409 saat kuota penuh. Hard delete di Riwayat Dokumen menghapus berkas dan record terkait.

## Pengujian dan validasi

Frontend, dari `smartdoc-frontend`:

```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build
```

Backend, dari `smartdoc-backend`:

```powershell
.\.venv-secure\Scripts\python.exe run_tests.py -q
```

Runner backend membuat disposable PostgreSQL database dan temporary storage, menjalankan migrations, lalu membersihkannya. Akun PostgreSQL memerlukan CREATE DATABASE permission. Integration tests tidak dijalankan langsung terhadap database aplikasi. Test fixtures tidak menjadi seed data pengguna.

Gunakan runner tersebut, karena sejumlah integration fixtures memakai akun UUID tetap yang disiapkan runner di database sementara. Nama file `test_all_features_e2e.py` menunjukkan cakupan backend/API, bukan browser E2E. Frontend memakai Node test runner untuk helper/transport; ini belum mencakup seluruh interaksi komponen di browser. Peta cakupan tersedia di [ARCHITECTURE](ARCHITECTURE.md#cakupan-tests-dan-batas-verifikasi).

Pengujian terarah kompresi:

```powershell
.\.venv-secure\Scripts\python.exe run_tests.py -q tests/test_pptx_balanced.py tests/test_pptx_preservation.py tests/test_pptx_upload_limits.py
```

Hasil backend terakhir: full suite 369 lulus pada database/storage disposable, termasuk 68 cases Google auth lokal. Frontend terbaru: 46 tests, typecheck, targeted lint auth tanpa error/warning, dan production build lulus; tetap 33 page routes aplikasi. Browser Google lokal memakai provider/API sintetis dan tidak membuktikan login Google interaktif sungguhan. Full lint baseline masih mempunyai warnings yang mengikuti T-050. Cakupan, bukti dan batas verifikasi berada pada [task](task.md). Browser E2E seluruh fitur/accessibility penuh, Linux process groups, load, disk-full, dan production deployment tetap mengikuti release checks.

## Batas implementasi

Halaman error tersedia untuk 404, 403, 500, dan 503. URL tidak dikenal memakai custom not-found; role mismatch/403 pada guard menampilkan akses ditolak; root error/global-error menangani kegagalan rendering; pemeriksaan session yang gagal menyediakan retry 503/500. Halaman bantuan publik berada di `/akses-ditolak` dan `/layanan-tidak-tersedia`. 401 tetap mengikuti refresh/login, dan error form/aksi tetap lokal. Angka pada UI error client tidak mengganti HTTP status dokumen yang sudah terkirim.

Dashboard/list memakai data API/database sebenarnya, tanpa dummy customer atau metrik. Status kosong/error ditampilkan secara eksplisit. Ownership dipusatkan di `services/document_policy.py`; Admin tidak memiliki content bypass. Engine CPU memakai disposable processes dengan timeout/cancellation dan cleanup. Sistem belum memakai distributed queue, automatic retry, atau automatic resume.

Google OAuth deployment/Admin/unlink, Brevo, Turnstile, external notifications, version history, trash/recovery, sharing, team workspace, dan billing belum diimplementasikan. OCR/template management berada di luar scope aktif. Detail kebutuhan dan batas produk tersedia di [PRD](PRD.md).

Tahap 2 lintas fitur memperbaiki polling/retry tanpa job ganda, unknown submit, error job aman, UTC timestamps, history counts dan cleanup staging/intermediate. Browser pemulihan memakai API sintetis; delapan smoke cases konversi memakai engine asli. Catatan dan batas pemeriksaan di [task.md](task.md#hasil-tahap-2-lintas-fitur---9-november-2026). Pengaturan resource untuk VPS dan optimasi RAM tetap tahap berikutnya.

## Lisensi

Proyek ini dibuat dan dikembangkan untuk kebutuhan manajemen pengolahan dokumen cerdas. Bebas digunakan dan dimodifikasi untuk pengembangan lebih lanjut.
