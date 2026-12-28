import React from 'react';
import { Faction, RoleId } from '../types/game';

interface IconProps {
  className?: string;
}

/** Main Siluman Akuntan Emblem: Masked Audit Ledger + Forensic Lens + Scale */
export const SilumanLogo: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sa-gold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Shield Crest */}
    <path
      d="M32 4L54 13V31C54 45.2 44.5 55.6 32 60C19.5 55.6 10 45.2 10 31V13L32 4Z"
      fill="#141923"
      stroke="url(#sa-gold)"
      strokeWidth="2.4"
    />
    {/* Ledger Lines */}
    <path d="M21 20H43M21 26H36" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
    {/* Phantom Mask / Scales Silhouette */}
    <path
      d="M19 32C23.5 29.5 28.5 31 32 34C35.5 31 40.5 29.5 45 32C44 38.5 39 42 32 42C25 42 20 38.5 19 32Z"
      fill="#1e293b"
      stroke="#f59e0b"
      strokeWidth="1.8"
    />
    {/* Glowing Audit Eyes */}
    <circle cx="26.5" cy="35.5" r="2.1" fill="#fbbf24" />
    <circle cx="37.5" cy="35.5" r="2.1" fill="#ef4444" />
    {/* Forensic Magnifier Handle Accent */}
    <path d="M32 45V53M26 50H38" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** Faction Emblem: Putih (Integrity Shield), Hitam (Syndicate Wax Seal), Netral (Scale Compass) */
export const FactionEmblem: React.FC<{ faction: Faction; className?: string }> = ({
  faction,
  className = 'w-5 h-5',
}) => {
  if (faction === 'PUTIH') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 2.5L20 6V12C20 16.9 16.6 20.5 12 22C7.4 20.5 4 16.9 4 12V6L12 2.5Z"
          fill="#064e3b"
          stroke="#34d399"
          strokeWidth="1.8"
        />
        <path
          d="M8.5 12.2L11 14.6L15.8 9.6"
          stroke="#a7f3d0"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (faction === 'HITAM') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#450a0a" stroke="#f87171" strokeWidth="1.8" />
        <path
          d="M8 9.5L12 12L16 9.5M8.5 15.5L15.5 15.5"
          stroke="#fca5a5"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="9.5" cy="11.5" r="1.2" fill="#ef4444" />
        <circle cx="14.5" cy="11.5" r="1.2" fill="#ef4444" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon
        points="12,2.5 21,12 12,21.5 3,12"
        fill="#2e1065"
        stroke="#c4b5fd"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="2.8" fill="#a78bfa" />
    </svg>
  );
};

/** 10 Bespoke Custom SVG Role Emblems */
export const RoleEmblem: React.FC<{ roleId: RoleId; className?: string }> = ({
  roleId,
  className = 'w-6 h-6',
}) => {
  switch (roleId) {
    case 'auditor_internal':
      // Magnifying Glass over Ledger
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="12.5" cy="12.5" r="6.5" stroke="#34d399" strokeWidth="2.2" fill="#064e3b" />
          <path d="M17.5 17.5L23.5 23.5" stroke="#6ee7b7" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M10 12.5H15M12.5 10V15" stroke="#a7f3d0" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'kasir_utama':
      // Vault Lock / Cash Cut-Off
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="20" height="16" rx="3" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="14" cy="14" r="3.8" stroke="#bae6fd" strokeWidth="1.8" />
          <path d="M14 10.2V17.8M10.2 14H17.8" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'staff_pajak':
      // Tax Invoice Seal
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M6 4H18L22 8V24H6V4Z" fill="#064e3b" stroke="#2dd4bf" strokeWidth="2" />
          <path d="M10 12H18M10 16H15M10 20H18" stroke="#99f6e4" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'kepala_gudang':
      // Warehouse Isometric Crate
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M14 4L23 9V19L14 24L5 19V9L14 4Z" fill="#1e3a5f" stroke="#60a5fa" strokeWidth="2" />
          <path d="M14 14L23 9M14 14L5 9M14 14V24" stroke="#93c5fd" strokeWidth="1.7" />
        </svg>
      );
    case 'hrd_kepatuhan':
      // ID Badge + Eye Sidak
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="20" height="16" rx="3" fill="#065f46" stroke="#34d399" strokeWidth="2" />
          <circle cx="11" cy="13" r="2.5" fill="#a7f3d0" />
          <path d="M7.5 19C8.2 16.8 13.8 16.8 14.5 19M16.5 12H21M16.5 16H20" stroke="#6ee7b7" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'dalang_fraud':
      // Phantom Crowned Ledger
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M5 20L7 9L12 13L14 6L16 13L21 9L23 20H5Z" fill="#7f1d1d" stroke="#f87171" strokeWidth="2" strokeLinejoin="round" />
          <path d="M6 23H22" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'orang_dalam':
      // Corporate Insider Target-Chain Badge
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" fill="#7f1d1d" stroke="#f87171" strokeWidth="2" />
          <circle cx="14" cy="11" r="3" fill="#fecaca" />
          <path d="M9.5 19.2C10.5 16.4 17.5 16.4 18.5 19.2" stroke="#fca5a5" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 2.5V5.5M14 22.5V25.5M2.5 14H5.5M22.5 14H25.5" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'pemalsu_ttd':
      // Forged Rubber Stamp / Nib
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path d="M11 6C11 4.5 17 4.5 17 6C17 9 15.5 11 16 14H12C12.5 11 11 9 11 6Z" fill="#7f1d1d" stroke="#fb7185" strokeWidth="1.8" />
          <rect x="6" y="14" width="16" height="5" rx="1.5" fill="#991b1b" stroke="#f87171" strokeWidth="1.8" />
          <path d="M5 22.5H23" stroke="#fca5a5" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'makelar_faktur':
      // Redacted / Censored Document
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="4" width="18" height="20" rx="2" fill="#450a0a" stroke="#f87171" strokeWidth="2" />
          <path d="M8.5 10H19.5M8.5 14.5H19.5M8.5 19H15" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'konsultan_eksternal':
      // Briefcase Escape
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="9" width="20" height="14" rx="2.5" fill="#3b0764" stroke="#c084fc" strokeWidth="2" />
          <path d="M10 9V6.5C10 5.7 10.7 5 11.5 5H16.5C17.3 5 18 5.7 18 6.5V9" stroke="#e9d5ff" strokeWidth="1.8" />
          <path d="M4 15H24" stroke="#a855f7" strokeWidth="1.6" />
        </svg>
      );
    case 'petugas_pajak_independen':
      // Crosshair Target
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="8" fill="#2e1065" stroke="#a78bfa" strokeWidth="2" />
          <circle cx="14" cy="14" r="3" fill="#c4b5fd" />
          <path d="M14 3V7M14 21V25M3 14H7M21 14H25" stroke="#ddd6fe" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
};
