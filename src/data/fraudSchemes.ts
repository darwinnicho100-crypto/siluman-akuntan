import { FraudScheme, FraudSchemeId } from '../types/game';

export const FRAUD_SCHEMES: Record<FraudSchemeId, FraudScheme> = {
  karyawan_hantu: {
    id: 'karyawan_hantu',
    name: 'Karyawan Hantu',
    englishName: 'Payroll Fraud',
    cashLoss: 250,
    expensePost: 'Pos Penggajian & Lembur',
    divisionChain: ['HRD', 'Kasir', 'Gudang'],
    headline: 'Ditemukan 14 nama pekerja lembur fiktif yang menerima transfer gaji penuh.',
    evidenceSnippet: 'Daftar lembur gudang malam tidak cocok dengan kartu absensi pintu utama, namun dana sudah cair.',
  },
  vendor_fiktif: {
    id: 'vendor_fiktif',
    name: 'Vendor Fiktif',
    englishName: 'Procurement Fraud',
    cashLoss: 300,
    expensePost: 'Pos Pembelian Vendor & Stok',
    divisionChain: ['Gudang', 'Pajak', 'Kasir'],
    headline: 'Pembayaran Rp 300 Jt cair ke CV pemasok bodong tanpa barang masuk gudang.',
    evidenceSnippet: 'Faktur pembelian mencantumkan NPWP tidak aktif dan surat jalan gudang memakai stempel lama.',
  },
  gali_lubang: {
    id: 'gali_lubang',
    name: 'Gali Lubang Tutup Lubang',
    englishName: 'Receivable Lapping',
    cashLoss: 250,
    expensePost: 'Pos Pelunasan Piutang Klien',
    divisionChain: ['Kasir', 'Auditor', 'Pajak'],
    headline: 'Dana pelunasan piutang klien besar digeser untuk menutup selisih bulan lalu.',
    evidenceSnippet: 'Tanggal setor rekening koran mundur 9 hari dibanding bukti potong PPh klien.',
  },
  hapus_aset: {
    id: 'hapus_aset',
    name: 'Penghapusan Aset Palsu',
    englishName: 'Fictitious Write-Off',
    cashLoss: 250,
    expensePost: 'Pos Penghapusan Inventaris',
    divisionChain: ['Gudang', 'Auditor', 'HRD'],
    headline: 'Unit perangkat kerja bernilai tinggi dihapusbukukan sebagai barang rusak lalu raib.',
    evidenceSnippet: 'Berita acara penghapusan ditandatangani di luar jam kerja tanpa lampiran foto kerusakan.',
  },
  bon_bodong: {
    id: 'bon_bodong',
    name: 'Bon Perjalanan & Jamuan Bodong',
    englishName: 'Expense Reimbursement',
    cashLoss: 200,
    expensePost: 'Pos Reimburse & Dinas Luar',
    divisionChain: ['Pajak', 'HRD', 'Auditor'],
    headline: 'Klaim reimburse tiket pesawat & jamuan klien bernilai Rp 200 Jt ternyata hasil editan.',
    evidenceSnippet: 'Surat tugas luar kota terbit di tanggal yang sama dengan log kehadiran rapat internal.',
  },
};

export const FRAUD_SCHEME_LIST: FraudScheme[] = Object.values(FRAUD_SCHEMES);
