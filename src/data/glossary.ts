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
    term: 'Dual Control (Tahan Pencairan)',
    category: 'Pengendalian Internal',
    definition:
      'Mekanisme otorisasi dua lapis milik Kasir. Menahan 50% dana yang hendak dibobol bila tepat mengunci otorisasi Bos Koruptor. Hasil "bukan Bos Koruptor" tidak berarti orang itu bersih.',
  },
  {
    term: 'Bukti Serah Terima (Kepala Gudang)',
    category: 'Pengendalian Internal',
    definition:
      'Catatan serah terima resmi untuk melindungi 1 pegawai dari seretan Orang Dalam saat Orang Dalam dipecat lewat voting. Tidak menahan Surat Mutasi Palsu.',
  },
  {
    term: 'Skorsing (HRD)',
    category: 'Tata Kelola',
    definition:
      'Wewenang sekali per game di siang hari untuk mencabut hak pilih 1 pegawai pada voting hari itu. Identitas HRD tetap rahasia.',
  },
  {
    term: 'Surat Mutasi Palsu (Orang Dalam)',
    category: 'Modus Fraud',
    definition:
      'Sekali per game mulai malam ke-2, Orang Dalam dapat menebak jabatan targetnya. Jika tepat, target langsung keluar dari game malam itu dan skill malamnya gagal.',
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
      'Forum pengambilan keputusan pecat bersama untuk 10 pemain. Seseorang dipecat jika suaranya terbanyak dan minimal 3 suara. Jika suara seimbang (seri) atau mayoritas abstain (>50% pemilih sah), tidak ada pegawai yang dipecat.',
  },
  {
    term: 'Karyawan (Pegawai Umum)',
    category: 'Peran Tim Putih',
    definition:
      'Pegawai jujur tanpa skill malam. Mengandalkan diskusi siang dan suara voting. Tidak dapat diterima dua game berturut-turut oleh pemain yang sama.',
  },
];
