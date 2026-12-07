# Misi Magang

Tracker lamaran magang (Vite + JavaScript biasa) dengan penyimpanan di **Supabase**:
login email lewat *magic link*, satu baris data per user, dan **Row Level Security** supaya
hanya akunmu yang bisa membaca/menulis datanya. Siap di-deploy ke **Vercel**.

Fitur sama seperti versi artifact: pita harian, streak, quick-add, tracker + drawer detail &
skor kecocokan, daftar lowongan, template pesan, setelan, ekspor CSV/JSON (unduhan biasa
di browser), salin & impor JSON. Data juga dicadangkan di `localStorage` browser.

## Struktur

```
index.html            markup halaman
src/main.js           logika aplikasi + sinkronisasi Supabase
src/style.css         desain (sama dengan versi artifact)
supabase/schema.sql   SQL tabel + RLS
.env.example          contoh variabel lingkungan
```

## 1. Siapkan Supabase

1. Buat project di <https://supabase.com> (gratis cukup).
2. Buka **SQL Editor → New query**, tempel isi `supabase/schema.sql`, klik **Run**.
   Ini membuat tabel `public.trackers` (kolom `user_id`, `data` JSON, `updated_at`)
   dan policy RLS: user hanya bisa `select/insert/update/delete` baris dengan
   `user_id = auth.uid()`. User yang belum login tidak punya akses sama sekali.
3. **Authentication → Sign In / Providers → Email**: pastikan *Email* aktif.
   Magic link sudah bawaan (tidak perlu password).
4. **Authentication → URL Configuration**:
   - *Site URL*: URL Vercel kamu, mis. `https://misi-magang.vercel.app`
   - *Redirect URLs*: tambahkan `http://localhost:5173/**` dan `https://misi-magang.vercel.app/**`
     (sesuaikan dengan domainmu).
5. Ambil kunci di **Project Settings → API**: *Project URL* dan *anon public key*.
   Kunci `anon` memang boleh dipakai di browser — keamanannya dijaga RLS.
   **Jangan pernah** pakai `service_role` key di aplikasi ini.

### Supaya benar-benar cuma kamu

RLS sudah memastikan tiap user hanya melihat datanya sendiri. Supaya orang lain bahkan
tidak bisa bikin akun:

1. Jalankan aplikasi dan login sekali dengan emailmu (akun otomatis dibuat).
2. Setelah berhasil masuk, buka **Authentication → Sign In / Providers** lalu matikan
   **Allow new users to sign up**. Login berikutnya dengan emailmu tetap jalan;
   email lain akan ditolak.
3. (Opsional, lapisan tambahan) di bagian bawah `schema.sql` ada policy *restrictive*
   yang mengunci tabel hanya untuk satu alamat email. Ganti emailnya, hapus tanda `--`,
   lalu jalankan di SQL Editor.

## 2. Jalankan lokal

Butuh Node.js 18+.

```bash
npm install
```

```bash
cp .env.example .env
```

Isi `.env`:

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=anon-public-key-kamu
```

```bash
npm run dev
```

Buka <http://localhost:5173>, masukkan email, klik link di inbox.
File `.env` sudah masuk `.gitignore`, jadi tidak ikut ter-commit.

## 3. Deploy ke Vercel

1. Push repo ini ke GitHub.
2. Di <https://vercel.com> → **Add New → Project** → pilih repo `misi-magang`.
   Framework akan terdeteksi sebagai **Vite** (build `npm run build`, output `dist`).
3. Di **Environment Variables**, tambahkan `VITE_SUPABASE_URL` dan
   `VITE_SUPABASE_ANON_KEY` (nilai sama dengan `.env`).
4. Klik **Deploy**. Setelah dapat domain, pastikan domain itu sudah ada di
   *Site URL* / *Redirect URLs* Supabase (langkah 1.4).

Kalau env belum diisi saat build, halaman akan menampilkan pesan "Konfigurasi Supabase
belum ada" — isi variabelnya lalu **Redeploy**.

## Catatan data

- Seluruh tracker disimpan sebagai satu dokumen JSON di kolom `data` (satu baris per user).
- Simpan otomatis ~0,7 detik setelah perubahan; status tampil di kanan atas.
- Kalau cloud gagal, data tetap aman di browser dan dikirim lagi saat perubahan berikutnya.
- Pindah dari versi artifact: di versi lama buka **Setelan & data → Salin JSON**, lalu di
  versi web tempel ke kolom **Impor cadangan JSON** dan klik impor.
- Tombol **Keluar** menghapus cadangan lokal di browser itu (data di Supabase tetap ada).

## Update lowongan harian

Daftar di tab **Lowongan** dibaca dari `src/jobs.json` dan diperbarui otomatis tiap pagi
(±08.30 WIB) oleh tugas terjadwal Claude: cari lowongan magang terbaru, perbarui file itu,
lalu push ke `main` — Vercel otomatis deploy ulang.

Format tiap lowongan di `jobs`:

| field | isi |
|---|---|
| `c` | nama perusahaan |
| `r` | posisi |
| `k` | kategori: `direct`, `adjacent`, `general`, `backup` |
| `u` | link lowongan (https) — halaman yang sudah dibuka & dicek |
| `s` | status: `baru` (diposting ≤3 hari), `buka` (terverifikasi buka), `cek`, `program` |
| `dl` | deadline `YYYY-MM-DD` — hanya kalau tertulis jelas di postingan (opsional) |
| `p` | tanggal diposting `YYYY-MM-DD` (opsional) |
| `m` | lokasi · durasi · sistem kerja |
| `n` | ringkasan isi kerja & syarat penting |
| `fit` | skor kecocokan 0–100 dengan profil (lihat di bawah) |
| `why` | alasan singkat skor `fit` |
| `added` | tanggal masuk daftar `YYYY-MM-DD` |
| `v` | tanggal terakhir dicek masih buka `YYYY-MM-DD` |

`updated` di atas file = tanggal update terakhir (tampil di halaman).

### Skor "Paling cocok untukku" (`fit`)

Profil: S1 Manajemen konsentrasi Keuangan FEB UI semester 7, mulai Januari 2027, 3–6 bulan,
Jakarta/Tangerang/BSD/remote, FMVA sedang ditempuh, belum ada pengalaman kerja Finance.

| bobot | kriteria |
|---|---|
| 40 | relevansi Finance & isi kerja analitis (IB/equity/FP&A/strategi keuangan tinggi; admin/operasional rendah) |
| 25 | kelayakan: menerima mahasiswa aktif semester 7 (turun tajam kalau wajib fresh grad / tidak ada kelas aktif) |
| 20 | waktu: bisa mulai Januari 2027 & durasi 3–6 bulan |
| 10 | lokasi & sistem kerja dalam area |
| 5 | brand / eksposur industri |

Lowongan yang tidak memenuhi syarat dasar (wajib fresh graduate, mulai sebelum Desember,
di luar area) tidak dimasukkan.
