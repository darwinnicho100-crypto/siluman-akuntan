import { RoleDefinition, RoleId } from '../types/game';

export const ROLES: Record<RoleId, RoleDefinition> = {
  auditor_internal: {
    id: 'auditor_internal',
    name: 'Auditor Internal',
    shortName: 'Auditor',
    faction: 'PUTIH',
    division: 'Audit',
    divisionTag: 'Auditor',
    abilityName: 'Audit Jejak (Vouching)',
    nightPrompt: 'Pilih 1 pegawai untuk di-vouching otorisasi & rantai divisinya.',
    summary: 'Vouching otorisasi 1 pegawai + cek apakah divisinya masuk Rantai 3 Divisi hari ini.',
    details:
      'Malam hari melakukan vouching otorisasi pada 1 pegawai. Mendeteksi anggota Sindikat atau korban Stempel Palsu, serta memberi tahu apakah jabatan target terlibat dalam Rantai 3 Divisi pagi itu.',
    needsNightTarget: true,
  },
  kasir_utama: {
    id: 'kasir_utama',
    name: 'Kasir Utama',
    shortName: 'Kasir',
    faction: 'PUTIH',
    division: 'Kasir',
    divisionTag: 'Kasir',
    abilityName: 'Dual Control Kas',
    nightPrompt: 'Kunci 1 akun dengan Dual Control (tahan Stempel Palsu & blokir 50% fraud Dalang).',
    summary: 'Kunci 1 akun (tolak Stempel Palsu, tahan 50% dana jika kena Dalang) + info eksklusif rekening bobol.',
    details:
      'Menerapkan Dual Control pada 1 pegawai: menggagalkan Stempel Palsu pada target tersebut, dan jika tepat mengunci Dalang Fraud, 50% dana fraud berhasil ditahan! Tiap pagi otomatis melihat nomor rekening & jam mutasi terbobol.',
    needsNightTarget: true,
  },
  staff_pajak: {
    id: 'staff_pajak',
    name: 'Staff Pajak',
    shortName: 'Pajak',
    faction: 'PUTIH',
    division: 'Pajak',
    divisionTag: 'Pajak',
    abilityName: 'Uji Faktur Pajak',
    nightPrompt: 'Uji keabsahan faktur pajak, NPWP & bukti potong 1 pegawai.',
    summary: 'Vouching faktur pajak, NPWP, dan bukti potong PPh pada 1 akun pegawai.',
    details:
      'Malam hari melakukan vouching faktur pajak, kwitansi, dan bukti potong PPh milik 1 pegawai. Akurat mendeteksi dokumen fiktif Sindikat, namun dapat terkecoh bila target ditempeli Stempel Palsu.',
    needsNightTarget: true,
  },
  kepala_gudang: {
    id: 'kepala_gudang',
    name: 'Kepala Gudang',
    shortName: 'Gudang',
    faction: 'PUTIH',
    division: 'Gudang',
    divisionTag: 'Gudang',
    abilityName: 'Opname Fisik Aset',
    nightPrompt: 'Cek kesesuaian fisik stok & berita acara aset pada akun 1 pegawai.',
    summary: 'Opname fisik stok barang & inventaris pada berkas serah-terima 1 pegawai.',
    details:
      'Malam hari mengecek fisik stok & aset yang dikelola atau ditandatangani 1 pegawai. Mendeteksi selisih fisik mencurigakan milik Sindikat atau berkas logistik yang terkena Stempel Palsu.',
    needsNightTarget: true,
  },
  hrd_kepatuhan: {
    id: 'hrd_kepatuhan',
    name: 'HRD & Kepatuhan',
    shortName: 'HRD',
    faction: 'PUTIH',
    division: 'HRD',
    divisionTag: 'HRD',
    abilityName: 'Log ERP & Sidak (1x)',
    nightPrompt: 'Cek log login ERP Jam Gelap milik 1 pegawai.',
    summary: 'Cek log login ERP malam + 1x Sidak Absensi Siang ke seluruh Komite Audit.',
    details:
      'Malam hari mengecek apakah 1 pegawai login ke ERP pada Jam Posting Gelap. Di fase Siang, punya 1x wewenang Sidak Absensi untuk membuka log akses pegawai secara publik di ruang Sidang Komite Audit.',
    needsNightTarget: true,
    hasDaySidak: true,
  },
  dalang_fraud: {
    id: 'dalang_fraud',
    name: 'Dalang Fraud',
    shortName: 'Dalang',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Jurnal Siluman',
    nightPrompt: 'Pilih 1 dari 5 Skema Fraud untuk menguras kas perusahaan malam ini.',
    summary: 'Otak penggelapan. Memilih Skema Fraud tiap malam (jika di-PHK, sisa sindikat hanya bisa tarik Rp 100 Jt).',
    details:
      'Pemimpin Sindikat Gelap. Menentukan 1 dari 5 Skema Fraud tiap malam untuk membobol kas. Jika terkunci Dual Control Kasir, 50% dana tertahan. Jika Dalang di-PHK, sindikat tersisa hanya bisa melakukan Penutupan Jejak Darurat (-Rp 100 Jt).',
    needsNightTarget: false,
    choosesFraudScheme: true,
  },
  pemalsu_ttd: {
    id: 'pemalsu_ttd',
    name: 'Pemalsu Tanda Tangan',
    shortName: 'Pemalsu',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Stempel Palsu',
    nightPrompt: 'Tanam Stempel Palsu pada 1 pegawai Tim Putih agar terjejak di Memo Pagi & audit.',
    summary: 'Menanam paraf palsu pada 1 pegawai Tim Putih (meninggalkan jejak palsu di Memo Pagi & hasil audit).',
    details:
      'Kaki tangan Sindikat Gelap. Menanam Stempel Palsu pada berkas 1 pegawai Tim Putih sehingga muncul jejak paraf mencurigakan di Memo Audit Pagi dan mengelabui pemeriksaan malam — kecuali korban dilindungi Dual Control Kasir.',
    needsNightTarget: true,
  },
  makelar_faktur: {
    id: 'makelar_faktur',
    name: 'Makelar Faktur Bodong',
    shortName: 'Makelar',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Sensor Dokumen',
    nightPrompt: 'Pilih 1 pegawai untuk disensor laporan rahasianya besok pagi.',
    summary: 'Ekspansi Tim Hitam: mengacak & menyensor laporan rahasia 1 target besok pagi.',
    details:
      'Anggota ekspansi Sindikat Gelap. Menyensor laporan rahasia 1 pegawai keesokan paginya sehingga temuan malamnya teracak.',
    isExpansion: true,
    needsNightTarget: true,
  },
  konsultan_eksternal: {
    id: 'konsultan_eksternal',
    name: 'Konsultan Eksternal',
    shortName: 'Konsultan',
    faction: 'NETRAL',
    division: 'Eksternal',
    divisionTag: null,
    abilityName: 'Pesangon Kabur',
    nightPrompt: 'Amati 1 pegawai untuk membaca arah kecurigaan sidang.',
    summary: 'Solo Netral: menang sendirian jika berhasil diputus PHK oleh Sidang Komite Audit.',
    details:
      'Pihak luar oportunis. Menang solo seketika jika berhasil memancing Sidang Komite Audit untuk mem-PHK dirinya dan kabur membawa pesangon besar.',
    isExpansion: true,
    needsNightTarget: true,
  },
  petugas_pajak_independen: {
    id: 'petugas_pajak_independen',
    name: 'Petugas Pajak Independen',
    shortName: 'Pemeriksa',
    faction: 'NETRAL',
    division: 'Eksternal',
    divisionTag: null,
    abilityName: 'Tebak Dalang',
    nightPrompt: 'Tandai 1 pegawai sebagai kandidat Dalang Fraud.',
    summary: 'Solo Netral: menang sendirian jika di akhir laga tepat menebak Dalang Fraud.',
    details:
      'Pemeriksa independen yang mengincar kepala sindikat. Menandai 1 kandidat Dalang Fraud tiap malam; jika tepat di akhir laga, ia merebut kemenangan solo.',
    isExpansion: true,
    needsNightTarget: true,
  },
};

export const CORE_ROLE_IDS: RoleId[] = [
  'auditor_internal',
  'kasir_utama',
  'staff_pajak',
  'kepala_gudang',
  'hrd_kepatuhan',
  'dalang_fraud',
  'pemalsu_ttd',
];

export const EXPANSION_ROLE_IDS: RoleId[] = [
  'makelar_faktur',
  'konsultan_eksternal',
  'petugas_pajak_independen',
];

export function getActiveRoleIds(expansionEnabled: boolean, playerCount = 7): RoleId[] {
  if (!expansionEnabled) return [...CORE_ROLE_IDS];
  const extras = EXPANSION_ROLE_IDS.slice(0, Math.max(1, Math.min(3, playerCount - 7)));
  return [...CORE_ROLE_IDS, ...extras];
}
