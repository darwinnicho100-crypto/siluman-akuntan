export interface GlossaryTerm {
  term: string;
  category: string;
  definition: string;
}

export const AUDIT_GLOSSARY: GlossaryTerm[] = [
  {
    term: 'WTP (Wajar Tanpa Pengecualian)',
    category: 'Opini Audit',
    definition:
      'Kondisi opini audit terbaik. Laporan keuangan masih dinilai bersih dan wajar. Menurun 1 tingkat setiap kali Tim Putih salah mem-PHK rekan sendiri atau voting berakhir seri/abstain.',
  },
  {
    term: 'WDP & WDP- (Wajar Dengan Pengecualian)',
    category: 'Opini Audit',
    definition:
      'Peringatan keras terhadap integritas laporan keuangan perusahaan. Jika turun sekali lagi dari WDP-, perusahaan langsung jatuh ke status PAILIT dan Tim Hitam menang.',
  },
  {
    term: 'PAILIT (Disclaimer / Bangkrut)',
    category: 'Opini Audit',
    definition:
      'Status gagal audit total atau kehabisan kepercayaan. Begitu Opini Audit menyentuh PAILIT atau Kas menyentuh Rp 0 Jt, Sindikat Gelap (Tim Hitam) langsung memenangkan permainan.',
  },
  {
    term: 'Rantai 3 Divisi (Anti-Auto-Vote)',
    category: 'Mekanik Inti',
    definition:
      'Setiap Memo Audit Pagi selalu mengaitkan 3 divisi sekaligus (2 saksi jujur + 1 jalur pelaku). Mengaku memegang 1 jabatan tidak otomatis membuktikan pemain bersih atau bersalah.',
  },
  {
    term: 'Cut-Off Kas',
    category: 'Pengendalian Internal',
    definition:
      'Prosedur penguncian transaksi pada batas waktu tertentu. Di Siluman Akuntan, skill Cut-Off milik Kasir Utama menggagalkan jebakan Stempel Palsu pada akun target di malam tersebut.',
  },
  {
    term: 'Stempel Palsu (Framing)',
    category: 'Modus Sindikat',
    definition:
      'Taktik Pemalsu Tanda Tangan untuk menanam paraf tiruan pada berkas pegawai jujur sehingga hasil Audit Jejak, Uji Faktur, Opname Fisik, atau Cek Absensi menandainya sebagai tersangka.',
  },
  {
    term: 'Opname Fisik',
    category: 'Prosedur Audit',
    definition:
      'Pemeriksaan langsung terhadap keberadaan fisik stok barang dan inventaris di gudang untuk mencocokkannya dengan catatan pembukuan.',
  },
  {
    term: 'Sidak Absensi',
    category: 'Kepatuhan SDM',
    definition:
      'Wewenang khusus HRD & Kepatuhan (1x per pertandingan pada fase Siang) untuk membuka log akses ruang arsip/kantor milik 1 pegawai ke seluruh forum sidang.',
  },
  {
    term: 'Tutup Buku Kuartal (Hari ke-4)',
    category: 'Batas Waktu',
    definition:
      'Batas maksimal sidang investigasi adalah 4 hari. Jika Tim Putih bertahan hingga Tutup Buku Hari ke-4 dengan Sisa Kas > Rp 0 Jt dan Opini minimal WDP-, Tim Putih menang.',
  },
];
