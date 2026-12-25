# PR.SOCIAL WebKey — Vercel + Neon

Panel web untuk membuat dan mengelola lisensi yang cocok dengan verifier `webkey.py` pada paket PR.SOCIAL Telegram Bot yang diperiksa.

## Fitur

- Login administrator dengan password dari environment variable.
- Membuat key lisensi acak dengan label, paket (`basic`, `plus`, `pro`), batas perangkat 1–50, dan tanggal kedaluwarsa opsional.
- Menampilkan key lengkap hanya sekali saat dibuat. Database hanya menyimpan hash SHA-256 key.
- Mencabut/mengaktifkan kembali key dan mereset perangkat terdaftar.
- `POST /api/verify` kompatibel dengan payload bot: `key`, `deviceId`, `deviceName`, `product`.
- `GET /api/health` untuk pemeriksaan layanan.
- PostgreSQL digunakan untuk penyimpanan permanen; tidak menyimpan lisensi ke file lokal Vercel.

## Prasyarat

- Akun Vercel.
- Repository GitHub untuk mengimpor kode ke Vercel.
- Database PostgreSQL. Cara termudah adalah menghubungkan integrasi Neon dari Vercel Marketplace.

> Vercel Functions bersifat serverless. Jangan menyimpan key di file JSON/SQLite lokal aplikasi Vercel karena filesystem function tidak persisten. Project ini menggunakan Neon Postgres melalui `DATABASE_URL`.

## Deploy ke Vercel

1. Upload seluruh isi folder project ini ke repository GitHub baru. Pastikan `package.json`, `app/`, dan `lib/` berada di root repository, bukan terbungkus satu folder tambahan.
2. Di Vercel, pilih **Add New → Project**, lalu import repository tadi.
3. Tambahkan koneksi database Neon dari menu **Storage / Marketplace** pada project Vercel. Setelah terhubung, pastikan environment variable `DATABASE_URL` tersedia untuk **Production**. Integrasi Neon biasanya memasukkan `DATABASE_URL` secara otomatis.
4. Di **Project → Settings → Environment Variables**, tambahkan:

   | Name | Value |
   |---|---|
   | `ADMIN_PASSWORD` | Password admin yang panjang dan unik (minimal 12 karakter; disarankan 24+ karakter acak) |
   | `SESSION_SECRET` | Rahasia acak minimal 48 karakter; gunakan 64 karakter hex |
   | `DATABASE_URL` | Otomatis dari Neon, atau isi connection string pooled Neon jika belum otomatis |

5. Untuk membuat `SESSION_SECRET`, gunakan generator acak tepercaya atau perintah `openssl rand -hex 32`. Jangan gunakan contoh password atau secret dari README.
6. Pilih environment **Production** untuk ketiga variabel tersebut. Simpan, lalu deploy/redeploy project.
7. Buka `https://NAMA-PROJECT.vercel.app/api/health`. Hasil yang diharapkan:

   ```json
   {"ok":true,"service":"prsocial-webkey"}
   ```

8. Buka `https://NAMA-PROJECT.vercel.app/admin`, lalu login memakai `ADMIN_PASSWORD`.

Tabel lisensi dibuat otomatis pada request pertama. File `schema.sql` disertakan sebagai referensi jika ingin membuat tabel secara manual.

## Mengelola key

1. Login ke `/admin`.
2. Isi nama pengguna/catatan, paket, batas perangkat, dan tanggal kedaluwarsa jika diperlukan.
3. Klik **Buat key lisensi**.
4. Salin key yang muncul dan kirim kepada pengguna. Key lengkap tidak dapat dilihat lagi setelah panel ditutup; jika hilang, cabut key lama dan buat key baru.
5. Gunakan **Cabut** untuk memblokir key, **Aktifkan** untuk membuka kembali, dan **Reset perangkat** untuk menghapus ikatan perangkat yang sudah terdaftar.

Key yang dihasilkan memakai format `PRX-...`, sesuai pola karakter yang diperiksa bot.

## Sambungkan dengan bot Telegram PR.SOCIAL

Di file `config.py` bot pada Pterodactyl, isi bagian terkait seperti ini:

```python
TELEGRAM_BOT_TOKEN = "TOKEN_BOTFATHER"
TELEGRAM_OWNER_ID = ""
PR_SOCIAL_API_TOKEN = ""

WEBKEY_URL = "https://NAMA-PROJECT.vercel.app"
WEBKEY_LICENSE_KEY = ""

TELEGRAM_ADMIN_ID = "TELEGRAM_ID_ADMIN"
TELEGRAM_SELF_SERVICE = "1"
TELEGRAM_USERS_FILE = ""
TELEGRAM_QUEUE_DB = "bot-data/telegram_queue.sqlite3"
```

Catatan:
- `WEBKEY_URL` adalah domain dasar Vercel saja, jangan tambahkan `/api/verify`.
- Dalam mode multi-user/self-service, `WEBKEY_LICENSE_KEY` dan `PR_SOCIAL_API_TOKEN` di config dikosongkan. Setiap pengguna mengirim key WebKey dan token PR.SOCIAL miliknya melalui `/activate`.
- `TELEGRAM_OWNER_ID` harus kosong agar bot memilih mode self-service. Isi `TELEGRAM_ADMIN_ID` dengan Telegram ID admin.
- Jangan membagikan `config.py` berisi token bot.
- Folder `bot-data` harus tetap ada di storage server Pterodactyl supaya profil dan antrean SQLite bot tidak hilang saat restart.

Pengguna mengirim melalui chat pribadi bot:

```text
/start
/activate KEY_WEBKEY TOKEN_PR_SOCIAL
```

Bot yang diunggah menggunakan payload verifikasi berikut:

```json
{
  "key": "PRX-...",
  "deviceId": "prsocial-telegram-123456789",
  "deviceName": "Bot Telegram PR.SOCIAL",
  "product": "prsocial-telegram-bot"
}
```

Endpoint sukses mengembalikan `ok: true`, `valid: true`, `status: "active"`, serta `expiresAt` ISO-8601 atau `null`. Key tidak ditemukan mengembalikan HTTP 404. Key kedaluwarsa/dicabut atau melewati batas perangkat mengembalikan HTTP 403 dengan status yang dikenali bot.

## Menjalankan lokal (opsional)

```bash
cp .env.example .env.local
# Isi DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET dalam .env.local
npm install
npm run dev
```

Buka `http://localhost:3000/admin`.

## Catatan keamanan

- Jangan commit `.env.local` atau membagikan `DATABASE_URL`, `ADMIN_PASSWORD`, dan `SESSION_SECRET`.
- Password dashboard harus unik dan panjang. Rotasi password/secret jika pernah bocor.
- Aplikasi hanya menerima produk `prsocial-telegram-bot`, sesuai verifier dalam paket bot yang diberikan.
- Semua lisensi yang dibuat di panel dapat dipakai untuk aktivasi bot ini. Menetapkan batas perangkat `1` akan mengikat satu key ke satu Telegram ID karena bot membentuk `deviceId` dari Telegram ID.
- Paket (`basic`/`plus`/`pro`) hanya label administratif pada versi ini; validasi yang diterapkan saat ini adalah status, tanggal kedaluwarsa, dan batas perangkat.


## Diagnosis jika `/api/verify` mengembalikan HTTP 503

`/api/health` hanya memastikan koneksi database dasar; endpoint verify juga menjalankan query lisensi dan pendaftaran perangkat. Build ini mencatat diagnostic yang disanitasi (tanpa request body, license key, atau database URL) di Vercel Function Logs. Buka **Vercel → Project → Logs**, filter `/api/verify`, lalu lihat `diagnosticId`, `code`, dan `message`. Jangan membagikan nilai rahasia atau connection string.
