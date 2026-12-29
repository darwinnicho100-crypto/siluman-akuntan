import { RoleDefinition, RoleId } from '../types/game';

export const PLAYER_COUNT = 10;

export const ROLES: Record<RoleId, RoleDefinition> = {
  auditor_internal: {
    id: 'auditor_internal',
    name: 'Auditor',
    shortName: 'Auditor',
    faction: 'PUTIH',
    division: 'Audit',
    divisionTag: 'Auditor',
    abilityName: 'Audit Transaksi',
    nightPrompt: 'Pilih 1 orang untuk dicek catatan transaksinya.',
    summary: 'Tiap malam cek 1 orang, hasilnya bersih atau mencurigakan.',
    details: 'Tiap malam cek 1 orang, hasilnya bersih atau mencurigakan.',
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
    nightPrompt: 'Pilih 1 orang untuk dicek faktur pajaknya.',
    summary: 'Tiap malam cek 1 orang lewat faktur pajaknya, hasilnya bersih atau mencurigakan.',
    details: 'Tiap malam cek 1 orang lewat faktur pajaknya, hasilnya bersih atau mencurigakan.',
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
    nightPrompt: 'Pilih 1 orang untuk dikunci pencairannya malam ini.',
    summary:
      'Tiap malam kunci 1 orang. Kalau dia Bos Koruptor, uang yang hilang cuma setengah dan kamu tahu dialah Bos.',
    details:
      'Tiap malam kunci 1 orang. Kalau dia Bos Koruptor, uang yang hilang cuma setengah dan kamu tahu dialah Bos.',
    needsNightTarget: true,
  },
  kepala_gudang: {
    id: 'kepala_gudang',
    name: 'Kepala Gudang',
    shortName: 'Gudang',
    faction: 'PUTIH',
    division: 'Gudang',
    divisionTag: 'Gudang',
    abilityName: 'Bukti Serah Terima',
    nightPrompt: 'Pilih 1 orang untuk dilindungi dari seretan Orang Dalam besok.',
    summary:
      'Tiap malam lindungi 1 orang supaya tidak ikut terseret kalau Orang Dalam dipecat besoknya.',
    details:
      'Tiap malam lindungi 1 orang supaya tidak ikut terseret kalau Orang Dalam dipecat besoknya.',
    needsNightTarget: true,
  },
  hrd_kepatuhan: {
    id: 'hrd_kepatuhan',
    name: 'HRD',
    shortName: 'HRD',
    faction: 'PUTIH',
    division: 'HRD',
    divisionTag: 'HRD',
    abilityName: 'Skorsing',
    nightPrompt: 'Tidak ada aksi malam. Skorsing dipakai sekali di siang hari.',
    summary:
      'Sekali per game di siang hari, buat 1 orang tidak bisa vote hari itu. Semua tahu siapa yang diskors, tapi tidak tahu siapa HRD-nya.',
    details:
      'Sekali per game di siang hari, buat 1 orang tidak bisa vote hari itu. Semua tahu siapa yang diskors, tapi tidak tahu siapa HRD-nya.',
    needsNightTarget: false,
    hasDaySkorsing: true,
  },
  karyawan: {
    id: 'karyawan',
    name: 'Karyawan',
    shortName: 'Karyawan',
    faction: 'PUTIH',
    division: 'Umum',
    divisionTag: null,
    abilityName: 'Tanpa Skill',
    nightPrompt: 'Tidak ada aksi malam. Ikuti diskusi siang dan bantu voting.',
    summary:
      'Tidak punya skill, cuma ikut diskusi dan vote. Tidak bisa didapat dua game berturut-turut.',
    details:
      'Tidak punya skill, cuma ikut diskusi dan vote. Tidak bisa didapat dua game berturut-turut.',
    needsNightTarget: false,
  },
  dalang_fraud: {
    id: 'dalang_fraud',
    name: 'Bos Koruptor',
    shortName: 'Bos',
    faction: 'HITAM',
    division: 'Sindikat',
    divisionTag: null,
    abilityName: 'Bobol Kas',
    nightPrompt: 'Bobol kas kantor Rp 250 Jt malam ini.',
    summary:
      'Mencuri Rp 250 Jt tiap malam. Kalau Bos sudah dipecat, sisa koruptor cuma bisa mencuri Rp 100 Jt.',
    details:
      'Mencuri Rp 250 Jt tiap malam. Kalau Bos sudah dipecat, sisa koruptor cuma bisa mencuri Rp 100 Jt.',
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
    abilityName: 'Tandai Target & Surat Mutasi Palsu',
    nightPrompt:
      'Tandai 1 orang (ikut terseret kalau kamu dipecat). Mulai malam ke-2, sekali per game boleh tebak jabatannya.',
    summary:
      'Tiap malam tandai 1 orang yang ikut terseret kalau kamu dipecat. Mulai malam ke-2, sekali per game boleh kirim Surat Mutasi Palsu untuk menebak jabatannya.',
    details:
      'Tiap malam tandai 1 orang yang ikut terseret kalau kamu dipecat. Mulai malam ke-2, sekali per game boleh tebak jabatan target: benar langsung keluar, salah surat hangus.',
    needsNightTarget: true,
    hasNightMutation: true,
  },
  konsultan_eksternal: {
    id: 'konsultan_eksternal',
    name: 'Konsultan Licik',
    shortName: 'Konsultan',
    faction: 'NETRAL',
    division: 'Eksternal',
    divisionTag: null,
    abilityName: 'Pancing Pecat',
    nightPrompt: 'Tidak ada aksi malam. Pancing orang lain memecatmu saat voting.',
    summary:
      'Menang sendirian kalau dipecat lewat voting. Terseret Orang Dalam atau Surat Mutasi tidak dihitung.',
    details:
      'Menang sendirian kalau dipecat lewat voting. Terseret Orang Dalam atau Surat Mutasi tidak dihitung.',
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
    nightPrompt: 'Tebak siapa Bos Koruptor malam ini.',
    summary:
      'Tiap malam tebak siapa Bos. Menang kalau tebakan terakhirmu benar dan kamu masih bertahan saat game selesai.',
    details:
      'Tiap malam tebak siapa Bos. Menang kalau tebakan terakhirmu benar dan kamu masih bertahan saat game selesai.',
    needsNightTarget: true,
  },
};

export const ALL_ROLE_IDS: RoleId[] = [
  'auditor_internal',
  'staff_pajak',
  'kasir_utama',
  'kepala_gudang',
  'hrd_kepatuhan',
  'karyawan',
  'dalang_fraud',
  'orang_dalam',
  'konsultan_eksternal',
  'petugas_pajak_independen',
];

export const NON_BLACK_ROLE_IDS: RoleId[] = ALL_ROLE_IDS.filter(
  (id) => ROLES[id].faction !== 'HITAM'
);

export function getActiveRoleIds(): RoleId[] {
  return [...ALL_ROLE_IDS];
}
