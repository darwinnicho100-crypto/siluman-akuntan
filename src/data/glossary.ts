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
      'Opini audit terbaik. Laporan keuangan disajikan wajar dalam semua hal yang material. Opini hanya turun jika Komite Audit salah mem-PHK pegawai Tim Putih yang jujur.',
  },
  {
    term: 'WDP (Wajar Dengan Pengecualian)',
    category: 'Opini SA 705',
    definition:
      'Terdapat penyimpangan material namun belum pervasif. Peringatan tahap pertama akibat salah PHK pada Sidang Komite Audit.',
  },
  {
    term: 'TW (Tidak Wajar / Adverse)',
    category: 'Opini SA 705',
    definition:
      'Salah saji dinilai material sekaligus pervasif. Kondisi kritis — satu kesalahan PHK lagi akan menjatuhkan opini ke TMP dan memenangkan Sindikat Gelap.',
  },
  {
    term: 'TMP (Tidak Menyatakan Pendapat / Disclaimer)',
    category: 'Opini SA 705',
    definition:
      'Krisis tata kelola dan gagal audit total karena bukti tidak memadai/pervasif. Jika opini jatuh ke TMP atau Kas menyentuh Rp 0 Jt, Sindikat Gelap langsung menang.',
  },
  {
    term: 'Dual Control (Pengendalian Ganda)',
    category: 'Pengendalian Internal',
    definition:
      'Mekanisme otorisasi dua lapis milik Kasir Utama. Menggagalkan jebakan Stempel Palsu pada target dan memblokir 50% dana fraud bila tepat mengunci Dalang Fraud.',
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
      'Forum pengambilan keputusan PHK bersama. Jika suara seimbang (seri) atau mayoritas abstain (>50%), tidak ada pegawai yang di-PHK dan Opini Audit tetap aman.',
  },
  {
    term: 'Stempel Palsu (Framing)',
    category: 'Modus Sindikat',
    definition:
      'Paraf tiruan dari Pemalsu Tanda Tangan yang memunculkan jejak mencurigakan di Memo Audit Pagi sekaligus mengecoh pemeriksaan malam, kecuali dicegah Dual Control Kasir.',
  },
];
