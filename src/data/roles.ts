import { RoleDefinition, RoleId } from '../types/game';

export const ROLES: Record<RoleId, RoleDefinition> = {
  auditor_internal: {
    id: 'auditor_internal',
    name: 'Auditor Internal',
    shortName: 'Auditor',
    faction: 'PUTIH',
    division: 'Audit',
    divisionTag: 'Auditor',
    abilityName: 'Audit Jejak',
    nightPrompt: 'Pilih 1 pegawai untuk diperiksa jejak buku besar & otorisasi malamnya.',
    summary: 'Memeriksa 1 pegawai setiap malam untuk mendeteksi indikasi kecurangan atau paraf janggal.',
    details:
      'Setiap malam melakukan Audit Jejak pada 1 akun pegawai. Hasilnya menunjukkan akun BERSIH atau TERINDIKASI PENYIMPANGAN. Hati-hati: korban Stempel Palsu akan tampak terindikasi penyimpangan.',
    needsNightTarget: true,
  },
  kasir_utama: {
    id: 'kasir_utama',
    name: 'Kasir Utama',
    shortName: 'Kasir',
    faction: 'PUTIH',
    division: 'Kasir',
    divisionTag: 'Kasir',
    abilityName: 'Cut-Off Kas',
    nightPrompt: 'Pilih 1 akun pegawai untuk dikunci (Cut-Off) agar aman dari Stempel Palsu.',
    summary: 'Mengunci 1 akun per malam dari Stempel Palsu & otomatis melihat pos pengeluaran kas tiap pagi.',
    details:
      'Saat malam, melakukan Cut-Off pada 1 akun pegawai sehingga Stempel Palsu yang ditanam pada target tersebut gagal total. Setiap pagi, Kasir Utama otomatis menerima rincian pos pencairan kas yang bobol.',
    needsNightTarget: true,
  },
  staff_pajak: {
    id: 'staff_pajak',
    name: 'Staff Pajak',
    shortName: 'Pajak',
    faction: 'PUTIH',
    division: 'Pajak',
    divisionTag: 'Pajak',
    abilityName: 'Uji Faktur',
    nightPrompt: 'Pilih 1 pegawai untuk diuji keabsahan faktur & bukti potong pajaknya.',
    summary: 'Menguji faktur dan NPWP dokumen pada 1 akun pegawai setiap malam.',
    details:
      'Melakukan Uji Faktur pada 1 pegawai di malam hari untuk melihat kecocokan dokumen pajak dan transaksi vendor. Hasil pemeriksaan dapat terkecoh oleh jebakan Stempel Palsu.',
    needsNightTarget: true,
  },
  kepala_gudang: {
    id: 'kepala_gudang',
    name: 'Kepala Gudang',
    shortName: 'Gudang',
    faction: 'PUTIH',
    division: 'Gudang',
    divisionTag: 'Gudang',
    abilityName: 'Opname Fisik',
    nightPrompt: 'Pilih 1 pegawai untuk dilakukan opname fisik stok & inventaris pada akunnya.',
    summary: 'Mengecek fisik stok barang dan berita acara inventaris pada akun 1 pegawai.',
    details:
      'Melakukan Opname Fisik stok barang dan penghapusan aset yang terkait dengan 1 akun pegawai setiap malam. Jika target adalah pelaku atau terkena Stempel Palsu, ditemukan selisih fisik mencurigakan.',
    needsNightTarget: true,
  },
  hrd_kepatuhan: {
    id: 'hrd_kepatuhan',
    name: 'HRD & Kepatuhan',
    shortName: 'HRD',
    faction: 'PUTIH',
    division: 'HRD',
    divisionTag: 'HRD',
    abilityName: 'Sidak Absensi (1x Siang)',
    nightPrompt: 'Pilih 1 pegawai untuk dicek log absensi & akses gedung malam harinya.',
    summary: 'Mengecek log absensi malam + punya 1x skill Siang untuk membuka log akses pegawai ke publik.',
    details:
      'Malam hari mengecek log absensi 1 pegawai. Pada fase Siang, memiliki 1x wewenang Sidak Absensi untuk memaksa 1 pegawai membuka log akses ruang server/arsip ke seluruh peserta sidang.',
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
    summary: 'Otak penggelapan. Memilih 1 Skema Fraud setiap malam untuk membobol kas kantor.',
    details:
      'Pemimpin Sindikat Gelap (Tim Hitam). Setiap malam menentukan 1 dari 5 Skema Fraud yang akan dieksekusi untuk menguras kas perusahaan dan menyeret Rantai 3 Divisi ke dalam kecurigaan.',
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
    nightPrompt: 'Pilih 1 pegawai Tim Putih untuk dijebak dengan paraf/Stempel Palsu.',
    summary: 'Menanam paraf palsu pada 1 pegawai Tim Putih agar terlihat bersalah saat diaudit.',
    details:
      'Kaki tangan Sindikat Gelap. Malam hari menanam Stempel Palsu pada dokumen 1 pegawai Tim Putih sehingga pemeriksaan Auditor/Pajak/Gudang/HRD menandainya sebagai tersangka (gagal jika target di-Cut-Off Kasir).',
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
    nightPrompt: 'Pilih 1 pegawai untuk disensor/diacak laporan rahasianya besok pagi.',
    summary: 'Ekspansi Tim Hitam: mengacak dan menyensor laporan rahasia 1 target keesokan harinya.',
    details:
      'Anggota ekspansi Sindikat Gelap. Setiap malam dapat menargetkan 1 pegawai agar laporan rahasia divisinya keesokan pagi teracak/tersensor sehingga ia kesulitan membuktikan temuan malamnya.',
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
    nightPrompt: 'Amati 1 pegawai untuk memetakan arah kecurigaan sidang besok.',
    summary: 'Solo Netral: menang sendirian jika berhasil memancing forum untuk mem-PHK dirinya lewat voting.',
    details:
      'Pihak luar bermotif oportunis. Tidak berpihak pada Tim Putih maupun Tim Hitam. Jika berhasil membuat peserta sidang mem-PHK dirinya melalui voting, ia langsung menang solo dan kabur membawa pesangon besar.',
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
    nightPrompt: 'Pilih 1 pegawai untuk ditandai sebagai kandidat Dalang Fraud.',
    summary: 'Solo Netral: menang sendirian jika di akhir laga tepat menebak siapa Dalang Fraud.',
    details:
      'Pemeriksa independen yang mengincar kepala sindikat. Setiap malam mencatat profil 1 kandidat Dalang Fraud. Jika di akhir permainan tebakannya tepat menunjuk Dalang Fraud, ia merebut kemenangan solo.',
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
