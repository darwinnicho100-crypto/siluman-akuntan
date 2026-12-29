# Siluman Akuntan

Game web *social deduction* bertema audit & investigasi korporasi untuk **10 pemain** (10 peran unik).

## Daftar Peran (10 Pemain)

### Pihak Jujur (6)
1. **Auditor — Audit Transaksi**: tiap malam cek 1 orang, hasilnya bersih atau mencurigakan.
2. **Staff Pajak — Cek Faktur Pajak**: tiap malam cek 1 orang lewat faktur pajaknya, hasilnya bersih atau mencurigakan.
3. **Kasir — Tahan Pencairan**: tiap malam kunci 1 orang. Kalau dia Bos Koruptor, uang yang hilang cuma setengah dan Kasir tahu dialah Bos.
4. **Kepala Gudang — Bukti Serah Terima**: tiap malam lindungi 1 orang supaya tidak ikut terseret kalau Orang Dalam dipecat besoknya.
5. **HRD — Skorsing**: sekali per game di siang hari, buat 1 orang tidak bisa vote hari itu. Target diumumkan, identitas HRD tetap rahasia.
6. **Karyawan**: tidak punya skill, ikut diskusi dan vote. Tidak bisa didapat dua game berturut-turut.

### Koruptor (2)
7. **Bos Koruptor — Bobol Kas**: mencuri Rp 250 Jt tiap malam. Kalau sudah dipecat, sisa koruptor cuma bisa mencuri Rp 100 Jt.
8. **Orang Dalam — Tandai Target & Surat Mutasi Palsu**: tiap malam tandai 1 orang yang ikut terseret kalau dia dipecat. Mulai malam ke-2, sekali per game boleh tebak jabatan target: benar langsung keluar, salah surat hangus.

### Main Sendiri (2)
9. **Konsultan Licik — Pancing Pecat**: menang sendirian kalau dipecat lewat voting. Terseret Orang Dalam atau Surat Mutasi tidak dihitung.
10. **Pemeriksa Pajak — Tunjuk Bos**: tiap malam tebak siapa Bos. Menang kalau tebakan terakhirnya benar dan dia masih bertahan saat game selesai.

## Aturan Voting
Seseorang dipecat kalau suaranya terbanyak, tidak seri, dan minimal 3 suara. Kalau lebih dari setengah pemilih melewati voting, tidak ada yang dipecat.

## Mode Bermain
- **Main Bareng (Multiplayer Room 10 Kursi)**: Host dapat menambah atau menghapus bot satu per satu, atau mengisi semua kursi kosong dengan bot. Game dimulai saat tepat 10 kursi terisi. Teman yang bergabung saat kursi penuh oleh bot akan otomatis menggantikan bot.
- **Coba Sendiri (Solo)**: langsung bermain 1 pemain + 9 bot dengan 1 klik, atau acak lewat Roulette / Dev role picker.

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
