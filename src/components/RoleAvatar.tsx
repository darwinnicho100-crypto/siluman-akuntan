import React from 'react';
import { ROLES } from '../data/roles';
import { RoleId } from '../types/game';

import auditorIcon from '../assets/avatars/icons/auditor_internal.webp';
import staffPajakIcon from '../assets/avatars/icons/staff_pajak.webp';
import kasirIcon from '../assets/avatars/icons/kasir_utama.webp';
import gudangIcon from '../assets/avatars/icons/kepala_gudang.webp';
import hrdIcon from '../assets/avatars/icons/hrd_kepatuhan.webp';
import karyawanIcon from '../assets/avatars/icons/karyawan.webp';
import dalangIcon from '../assets/avatars/icons/dalang_fraud.webp';
import orangDalamIcon from '../assets/avatars/icons/orang_dalam.webp';
import konsultanIcon from '../assets/avatars/icons/konsultan_eksternal.webp';
import pemeriksaIcon from '../assets/avatars/icons/petugas_pajak_independen.webp';

import auditorPortrait from '../assets/avatars/portraits/auditor_internal.webp';
import staffPajakPortrait from '../assets/avatars/portraits/staff_pajak.webp';
import kasirPortrait from '../assets/avatars/portraits/kasir_utama.webp';
import gudangPortrait from '../assets/avatars/portraits/kepala_gudang.webp';
import hrdPortrait from '../assets/avatars/portraits/hrd_kepatuhan.webp';
import karyawanPortrait from '../assets/avatars/portraits/karyawan.webp';
import dalangPortrait from '../assets/avatars/portraits/dalang_fraud.webp';
import orangDalamPortrait from '../assets/avatars/portraits/orang_dalam.webp';
import konsultanPortrait from '../assets/avatars/portraits/konsultan_eksternal.webp';
import pemeriksaPortrait from '../assets/avatars/portraits/petugas_pajak_independen.webp';

export const ROLE_AVATAR_ICONS: Record<RoleId, string> = {
  auditor_internal: auditorIcon,
  staff_pajak: staffPajakIcon,
  kasir_utama: kasirIcon,
  kepala_gudang: gudangIcon,
  hrd_kepatuhan: hrdIcon,
  karyawan: karyawanIcon,
  dalang_fraud: dalangIcon,
  orang_dalam: orangDalamIcon,
  konsultan_eksternal: konsultanIcon,
  petugas_pajak_independen: pemeriksaIcon,
};

export const ROLE_AVATAR_PORTRAITS: Record<RoleId, string> = {
  auditor_internal: auditorPortrait,
  staff_pajak: staffPajakPortrait,
  kasir_utama: kasirPortrait,
  kepala_gudang: gudangPortrait,
  hrd_kepatuhan: hrdPortrait,
  karyawan: karyawanPortrait,
  dalang_fraud: dalangPortrait,
  orang_dalam: orangDalamPortrait,
  konsultan_eksternal: konsultanPortrait,
  petugas_pajak_independen: pemeriksaPortrait,
};

interface RoleAvatarProps {
  roleId: RoleId;
  variant?: 'icon' | 'portrait';
  alt?: string;
  className?: string;
}

export const RoleAvatar: React.FC<RoleAvatarProps> = ({
  roleId,
  variant = 'icon',
  alt,
  className = 'w-11 h-11',
}) => {
  const src = variant === 'portrait' ? ROLE_AVATAR_PORTRAITS[roleId] : ROLE_AVATAR_ICONS[roleId];
  const label = alt ?? ROLES[roleId].name;
  return (
    <img
      src={src}
      alt={label}
      draggable={false}
      decoding="async"
      className={`block object-cover select-none ${className}`}
    />
  );
};

interface MysteryAvatarProps {
  seat: number;
  isLight: boolean;
  className?: string;
}

/**
 * Neutral mystery silhouette shown for every player whose role is hidden.
 * Identical across all unknown roles — carries only the seat number.
 */
export const MysteryAvatar: React.FC<MysteryAvatarProps> = ({
  seat,
  isLight,
  className = 'w-11 h-11',
}) => {
  const bg = isLight ? '#DCE9E1' : '#24352E';
  const figure = isLight ? '#2C4A3E' : '#4E6B5F';
  const collar = isLight ? '#F7F9F8' : '#1A2621';
  const tie = isLight ? '#1F5C45' : '#E3B23C';

  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label={`Pegawai #${seat}`}
      className={`block select-none ${className}`}
    >
      <rect width="64" height="64" fill={bg} />
      {/* Neutral head-and-shoulders employee silhouette */}
      <circle cx="32" cy="24" r="11" fill={figure} />
      <path d="M12 64 C13 46 21 39 32 39 C43 39 51 46 52 64 Z" fill={figure} />
      {/* Simple collar & tie detail in ledger palette */}
      <polygon points="27,40 32,47 37,40" fill={collar} />
      <polygon points="30.5,45 33.5,45 34.5,58 32,61 29.5,58" fill={tie} />
    </svg>
  );
};
