# SILUMAN AKUNTAN

Game *social deduction* bertema audit forensik dan investigasi kejahatan korporasi untuk 6–10 pemain (standar 7 pemain), dibangun dengan **React + TypeScript + Vite + Tailwind CSS + Vitest**.

## Konsep Inti
- **Bebas Kalkulator**: Tidak ada hitung jurnal manual; investigasi berjalan lewat kontradiksi bukti dokumen, mutasi kas, absensi, dan alibi divisi.
- **Jabatan Kantor adalah Identitas Rahasia**: Baik **Tim Putih** (Divisi Integritas) maupun **Sindikat Gelap** (Tim Hitam) sama-sama menjaga kerahasiaan jabatan demi menghindari jebakan *Stempel Palsu*.
- **Mekanik Rantai 3 Divisi (Anti-Auto-Vote)**: Setiap Memo Audit Pagi mengikat 3 divisi sekaligus sehingga pengakuan 1 jabatan tidak langsung membuktikan seseorang bersih atau bersalah.

## Fitur Utama
1. **2 Mode Bermain**:
   - **Mode Solo Playtest (vs Smart Bot AI)**: Langsung dapat dimainkan tanpa setup database eksternal.
   - **Mode Multiplayer Online (Kode Room 6–10 Pemain)**: Arsitektur *room* berbasis Supabase Realtime (`VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`). Jika belum dikonfigurasi, aplikasi tetap berjalan mulus di Mode Solo tanpa error.
2. **Roda Pemutar Peran (1x-Locked Roulette Spinner)** berbasis `<canvas>` dengan animasi mulus, kunci 1x per pertandingan, dan lipatan *Mode Dev: Pilih Peran Manual*.
3. **7 Peran Inti + 3 Peran Ekspansi (8–10 Pemain)** serta **5 Skema Fraud Dinamis** (*Karyawan Hantu*, *Vendor Fiktif*, *Gali Lubang Tutup Lubang*, *Penghapusan Aset Palsu*, *Bon Perjalanan & Jamuan Bodong*).
4. **Tata Letak 100dvh Bebas Scroll Halaman** (Role Codex Sidebar, Top HUD Bar, Grid Avatar 4+3, Stream Memo & Chat, Bottom Action Dock).
5. **Index & Glosarium Interaktif** (*live search* + 3 tab), **Efek Suara Prosedural (Web Audio API)**, dan **Ekspor Log Sidang** ke clipboard.

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```

## Pengujian & Build Production
```bash
npm test
npm run build
```

## Konfigurasi Opsional Multiplayer (Supabase Realtime)
Salin `.env.example` menjadi `.env.local` lalu isi:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```
