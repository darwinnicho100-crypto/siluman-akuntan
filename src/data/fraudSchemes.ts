import { FraudScheme, FraudSchemeId } from '../types/game';

export const FRAUD_SCHEMES: Record<FraudSchemeId, FraudScheme> = {
  karyawan_hantu: {
    id: 'karyawan_hantu',
    name: 'Karyawan Hantu',
    englishName: 'Payroll Fraud',
    cashLoss: 250,
    expensePost: 'Pos Penggajian & Lembur',
    bankAccountDetail: 'Rekening Payroll #0041 (Batch Transfer 01:18 WIB)',
    divisionChain: ['HRD', 'Kasir', 'Auditor'],
    headline: '14 nama pegawai fiktif menerima transfer gaji & lembur penuh.',
    evidenceSnippet: 'Daftar payroll melampaui jumlah kontrak aktif dan lolos verifikasi transfer malam.',
  },
  vendor_fiktif: {
    id: 'vendor_fiktif',
    name: 'Vendor Fiktif',
    englishName: 'Procurement Fraud',
    cashLoss: 300,
    expensePost: 'Pos Pembelian & Penerimaan Barang',
    bankAccountDetail: 'Rekening Operasional #0019 (RTGS Pemasok 01:44 WIB)',
    divisionChain: ['Gudang', 'Pajak', 'Kasir'],
    headline: 'Pembayaran Rp 300 Jt cair ke CV pemasok bodong tanpa barang masuk gudang.',
    evidenceSnippet: 'Faktur pembelian mencantumkan NPWP tidak aktif dan berita acara terima barang janggal.',
  },
  gali_lubang: {
    id: 'gali_lubang',
    name: 'Gali Lubang Tutup Lubang',
    englishName: 'Receivable Lapping',
    cashLoss: 250,
    expensePost: 'Pos Pelunasan Piutang Klien',
    bankAccountDetail: 'Rekening Giro Piutang #0082 (Kliring Tertunda 00:55 WIB)',
    divisionChain: ['Kasir', 'Auditor', 'Pajak'],
    headline: 'Pelunasan piutang klien besar digeser untuk menutup selisih bulan lalu.',
    evidenceSnippet: 'Tanggal setor rekening koran mundur 9 hari dibanding bukti potong PPh klien.',
  },
  hapus_aset: {
    id: 'hapus_aset',
    name: 'Penghapusan Aset Palsu',
    englishName: 'Fictitious Write-Off',
    cashLoss: 250,
    expensePost: 'Pos Penghapusan Inventaris & Aset',
    bankAccountDetail: 'Jurnal Penyesuaian Aset Tetap #0107 (Posting 02:11 WIB)',
    divisionChain: ['Gudang', 'Auditor', 'Pajak'],
    headline: 'Unit aset bernilai tinggi dihapusbukukan sebagai barang rusak lalu raib.',
    evidenceSnippet: 'Berita acara penghapusan tanpa dokumentasi fisik dan memicu koreksi fiskal janggal.',
  },
  bon_bodong: {
    id: 'bon_bodong',
    name: 'Bon Perjalanan & Jamuan Bodong',
    englishName: 'Expense Reimbursement',
    cashLoss: 200,
    expensePost: 'Pos Reimburse & Dinas Luar',
    bankAccountDetail: 'Rekening Petty Cash & Reimburse #0054 (Pencairan 01:32 WIB)',
    divisionChain: ['HRD', 'Pajak', 'Kasir'],
    headline: 'Klaim reimburse tiket & jamuan klien Rp 200 Jt ternyata bukti editan.',
    evidenceSnippet: 'Surat tugas luar kota terbit di tanggal yang sama dengan absensi kantor.',
  },
};

export const EMERGENCY_SKIM_SCHEME: FraudScheme = {
  id: 'bon_bodong',
  name: 'Penutupan Jejak Darurat',
  englishName: 'Emergency Cover-Up Skim',
  cashLoss: 100,
  expensePost: 'Pos Biaya Lain-Lain (Darurat)',
  bankAccountDetail: 'Rekening Kas Kecil #0099 (Transfer Darurat 02:30 WIB)',
  divisionChain: ['Kasir', 'Auditor', 'HRD'],
  headline: 'Tanpa Dalang Fraud, sisa sindikat hanya mampu menarik dana darurat Rp 100 Jt.',
  evidenceSnippet: 'Pencairan bernilai kecil dilakukan tergesa-gesa untuk menghapus jejak dokumen.',
};

export const FRAUD_SCHEME_LIST: FraudScheme[] = Object.values(FRAUD_SCHEMES);
