import { RoleDefinition, RoleId } from '../types/game';

export const ROLES: Record<RoleId, RoleDefinition> = {
  auditor_internal: {
    id: 'auditor_internal',
    name: 'Auditor',
    shortName: 'Auditor',
    faction: 'PUTIH',
    division: 'Audit',
    divisionTag: 'Auditor',
    abilityName: 'Audit Transaksi',
    nightPrompt: 'Pilih 1 pegawai untuk diperiksa catatan transaksinya.',
    summary: 'Periksa catatan transaksi 1 pegawai untuk lihat bersih atau ada penyimpangan.',
    details: 'Periksa catatan transaksi 1 pegawai untuk lihat bersih atau ada penyimpangan.',
    needsNightTarget: true,
  },
  kasir_utama: {
    id: 'kasir_utama',
    name: 'Kasir',
    shortName: 'Kasir',
    faction: 'PUTIH',
    division: 'Kasir',
    divisionTag: 'Kasir',
    abilityName: 'Tahan Pencairan',
    nightPrompt: 'Pilih 1 pegawai untuk dikunci otorisasi transaksinya malam ini.',
    summary:
      'Kunci otorisasi 1 pegawai tiap malam. Kalau dia Bos Koruptor, uang yang hilang cuma setengah.',
    details:
      'Kunci otorisasi 1 pegawai tiap malam. Kalau dia Bos Koruptor, uang yang hilang cuma setengah.',
    needsNightTarget: true,
  },
  staff_pajak: {
    id: 'staff_pajak',
    name: 'Staff Pajak',
    shortName: 'Pajak',
    faction: 'PUTIH',
    division: 'Pajak',
    divisionTag: 'Pajak',
    abilityName: 'Cek Faktur Pajak',
    nightPrompt: 'Pilih 1 pegawai untuk diperiksa faktur pajak pengajuannya.',
    summary: 'Periksa faktur pajak atas pengajuan 1 pegawai untuk deteksi transaksi fiktif.',
    details: 'Periksa faktur pajak atas pengajuan 1 pegawai untuk deteksi transaksi fiktif.',
    needsNightTarget: true,
  },
  kepala_gudang: {
    id: 'kepala_gudang',
    name: 'Kepala Gudang',
    shortName: 'Gudang',
    faction: 'PUTIH',
    division: 'Gudang',
    divisionTag: 'Gudang',
    abilityName: 'Cek Surat Jalan',
    nightPrompt: 'Pilih 1 pegawai untuk dicocokkan surat jalannya dengan fisik gudang.',
    summary: 'Cocokkan surat jalan yang diajukan 1 pegawai dengan fisik barang di gudang.',
    details: 'Cocokkan surat jalan yang diajukan 1 pegawai dengan fisik barang di gudang.',
    needsNightTarget: true,
  },
  hrd_kepatuhan: {
    id: 'hrd_kepatuhan',
    name: 'HRD',
    shortName: 'HRD',
    faction: 'PUTIH',
    division: 'HRD',
    divisionTag: 'HRD',
    abilityName: 'Cek Absen',
    nightPrompt: 'Pilih 1 pegawai untuk dicek log akses/lembur malamnya.',
    summary: 'Cek log akses/lembur 1 pegawai tiap malam, plus 1x buka absennya saat siang.',
    details: 'Cek log akses/lembur 1 pegawai tiap malam, plus 1x buka absennya ke semua pemain saat siang.',
    needsNightTarget: true,
    hasDaySidak: true,
  },
  dalang_fraud: {
    id: 'dalang_fraud',
    name: 'Bos Koruptor',
    shortName: 'Bos',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Bobol Kas',
    nightPrompt: 'Kuras kas kantor malam ini diam-diam.',
    summary: 'Kuras kas kantor tiap malam diam-diam bersama tim koruptor.',
    details: 'Kuras kas kantor tiap malam diam-diam bersama tim koruptor.',
    needsNightTarget: false,
    choosesFraudScheme: true,
  },
  orang_dalam: {
    id: 'orang_dalam',
    name: 'Orang Dalam',
    shortName: 'Orang Dalam',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Tandai Target',
    nightPrompt: 'Pilih 1 pegawai non-koruptor jadi tumbal. Jika kamu dipecat, dia ikut terseret.',
    summary: 'Jadikan 1 pegawai non-koruptor tumbal tiap malam. Jika kamu dipecat, dia ikut terseret dipecat.',
    details: 'Jadikan 1 pegawai non-koruptor tumbal tiap malam. Jika kamu dipecat, dia ikut terseret dipecat.',
    needsNightTarget: true,
  },
  pemalsu_ttd: {
    id: 'pemalsu_ttd',
    name: 'Tukang Fitnah',
    shortName: 'Fitnah',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Fitnah',
    nightPrompt: 'Pilih 1 orang untuk difitnah malam ini.',
    summary: 'Palsukan tanda tangan otorisasi 1 pegawai supaya terlihat bersalah saat dicek.',
    details: 'Palsukan tanda tangan otorisasi 1 pegawai supaya terlihat bersalah saat dicek.',
    isExpansion: true,
    needsNightTarget: true,
  },
  konsultan_eksternal: {
    id: 'konsultan_eksternal',
    name: 'Konsultan Licik',
    shortName: 'Konsultan',
    faction: 'NETRAL',
    division: 'Eksternal',
    divisionTag: null,
    abilityName: 'Pancing Pecat',
    nightPrompt: 'Kamu tidak punya aksi malam. Tekan tombol di bawah untuk lanjut ke pagi.',
    summary:
      'Incar penalti kontrak: menang sendirian jika kamu dipecat lewat voting (tidak berlaku jika terseret Orang Dalam).',
    details:
      'Incar penalti kontrak: menang sendirian jika kamu dipecat lewat voting (tidak berlaku jika terseret Orang Dalam).',
    isExpansion: true,
    needsNightTarget: false,
  },
  petugas_pajak_independen: {
    id: 'petugas_pajak_independen',
    name: 'Pemeriksa Pajak',
    shortName: 'Pemeriksa',
    faction: 'NETRAL',
    division: 'Eksternal',
    divisionTag: null,
    abilityName: 'Tunjuk Bos',
    nightPrompt: 'Pilih 1 pegawai yang kamu yakini Bos Koruptor.',
    summary:
      'Tunjuk 1 pegawai yang kamu yakini Bos Koruptor. Kalau benar dan kamu masih bertahan, kamu menang saat game selesai.',
    details:
      'Tunjuk 1 pegawai yang kamu yakini Bos Koruptor. Kalau benar dan kamu masih bertahan, kamu menang saat game selesai.',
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
  'orang_dalam',
];

export const EXPANSION_ROLE_IDS: RoleId[] = [
  'pemalsu_ttd',
  'konsultan_eksternal',
  'petugas_pajak_independen',
];

export function getActiveRoleIds(expansionEnabled: boolean, playerCount = 7): RoleId[] {
  if (!expansionEnabled) return [...CORE_ROLE_IDS];
  const extras = EXPANSION_ROLE_IDS.slice(0, Math.max(1, Math.min(3, playerCount - 7)));
  return [...CORE_ROLE_IDS, ...extras];
}

export function getRoleSummary(roleId: RoleId, hasFramerInMatch: boolean): string {
  if (roleId === 'kasir_utama' && hasFramerInMatch) {
    return 'Kunci otorisasi 1 pegawai tiap malam. Kalau dia Bos Koruptor, uang yang hilang cuma setengah. Kalau dia target fitnah, fitnahnya batal.';
  }
  return ROLES[roleId].summary;
}
