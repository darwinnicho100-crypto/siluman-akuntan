export interface GlossaryTerm {
  term: string;
  category: string;
  definition: string;
}

export const AUDIT_GLOSSARY: GlossaryTerm[] = [
  {
    term: 'WTP (Wajar Tanpa Pengecualian)',
    category: 'Opini SA 700',
    definition:
      'Opini audit terbaik. Laporan keuangan disajikan wajar dalam semua hal yang material. Opini hanya turun jika Komite Audit salah memecat pegawai Tim Putih yang jujur.',
  },
  {
    term: 'WDP (Wajar Dengan Pengecualian)',
    category: 'Opini SA 705',
    definition:
      'Terdapat penyimpangan material namun belum pervasif. Peringatan tahap pertama akibat salah memecat pada Sidang Komite Audit.',
  },
  {
    term: 'TW (Tidak Wajar / Adverse)',
    category: 'Opini SA 705',
    definition:
      'Salah saji dinilai material sekaligus pervasif. Kondisi kritis — satu kesalahan memecat lagi akan menjatuhkan opini ke TMP dan memenangkan Tim Koruptor.',
  },
  {
    term: 'TMP (Tidak Menyatakan Pendapat / Disclaimer)',
    category: 'Opini SA 705',
    definition:
      'Krisis tata kelola dan gagal audit total karena bukti tidak memadai/pervasif. Jika opini jatuh ke TMP atau Kas menyentuh Rp 0 Jt, Tim Koruptor langsung menang.',
  },
  {
    term: 'Dual Control (Pengendalian Ganda)',
    category: 'Pengendalian Internal',
    definition:
      'Mekanisme otorisasi dua lapis milik Kasir. Memblokir 50% dana fraud bila tepat mengunci Bos Koruptor, dan membatalkan fitnah bila Tukang Fitnah ikut bermain.',
  },
  {
    term: 'Vouching (Uji Bukti Transaksi)',
    category: 'Prosedur Audit',
    definition:
      'Penelusuran dari catatan buku besar kembali ke dokumen sumber (faktur, surat tugas, bukti potong pajak) untuk memastikan transaksi benar-benar terjadi dan sah.',
  },
  {
    term: 'Opname Fisik Aset & Stok',
    category: 'Prosedur Audit',
    definition:
      'Pemeriksaan keberadaan fisik persediaan gudang dan aset tetap untuk mencocokkan berita acara penghapusan atau penerimaan barang.',
  },
  {
    term: 'Segregation of Duties (Pemisahan Tugas)',
    category: 'Tata Kelola',
    definition:
      'Prinsip pemisahan wewenang antara otorisasi, pencatatan, dan penyimpanan aset — dasar mekanik Rantai 3 Divisi di Siluman Akuntan.',
  },
  {
    term: 'Sidang Komite Audit',
    category: 'Tata Kelola',
    definition:
      'Forum pengambilan keputusan pecat bersama. Jika suara seimbang (seri) atau mayoritas abstain (>50%), tidak ada pegawai yang dipecat dan Opini Audit tetap aman.',
  },
  {
    term: 'Tanda Tangan Palsu (Fitnah)',
    category: 'Modus Tim Koruptor',
    definition:
      'Paraf tiruan dari Tukang Fitnah yang memunculkan jejak mencurigakan di Memo Audit Pagi sekaligus mengecoh pemeriksaan malam, kecuali dibatalkan Dual Control Kasir.',
  },
];
