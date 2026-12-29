import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Flag,
  Gavel,
  Menu,
  Moon,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AuditOpinion, GamePhase, RuleMode } from '../types/game';
import { SilumanLogo } from './BrandIcons';
import { GameButton } from './GameButton';

interface TopHudBarProps {
  ruleMode: RuleMode;
  day: number;
  maxDays: number;
  phase: GamePhase;
  opinion: AuditOpinion;
  wrongFires: number;
  maxWrongFires: number;
  cash: number;
  muted: boolean;
  isLight: boolean;
  daySecondsLeft: number | null;
  dayTotalSeconds: number;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onOpenMobileCodex: () => void;
}

function getPhaseInfo(phase: GamePhase) {
  switch (phase) {
    case 'NIGHT':
      return { label: 'MALAM', icon: <Moon className="w-4 h-4" /> };
    case 'MORNING':
      return { label: 'PAGI', icon: <Sunrise className="w-4 h-4" /> };
    case 'DAY':
      return { label: 'DISKUSI', icon: <Sun className="w-4 h-4" /> };
    case 'VOTE':
      return { label: 'VOTING', icon: <Gavel className="w-4 h-4" /> };
    default:
      return { label: 'SELESAI', icon: <Flag className="w-4 h-4" /> };
  }
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  ruleMode,
  day,
  maxDays,
  phase,
  opinion,
  wrongFires,
  maxWrongFires,
  cash,
  muted,
  isLight,
  daySecondsLeft,
  dayTotalSeconds,
  onToggleMute,
  onOpenGlossary,
  onOpenMobileCodex,
}) => {
  const prevCashRef = useRef(cash);
  const [cashHit, setCashHit] = useState(false);

  useEffect(() => {
    if (cash < prevCashRef.current) {
      setCashHit(true);
      const t = window.setTimeout(() => setCashHit(false), 450);
      prevCashRef.current = cash;
      return () => window.clearTimeout(t);
    }
    prevCashRef.current = cash;
  }, [cash]);

  const info = getPhaseInfo(phase);
  const showTimer =
    (phase === 'DAY' || phase === 'NIGHT' || phase === 'VOTE') &&
    daySecondsLeft !== null &&
    dayTotalSeconds > 0;
  const pct = showTimer ? Math.max(0, Math.min(100, (daySecondsLeft / dayTotalSeconds) * 100)) : 0;
  const isUrgent = showTimer && daySecondsLeft <= 10;
  const theme = isLight ? 'light' : 'dark';

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const cashLow = cash <= 300;
  const wrongHigh = wrongFires >= 2;

  return (
    <header
      className="relative z-20 shrink-0"
      style={{
        backgroundColor: isLight ? 'var(--kertas)' : 'var(--panel-malam)',
        borderBottom: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
        color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
      }}
    >
      <div className="px-1.5 sm:px-3 py-0.5 flex items-center justify-between gap-1.5 overflow-hidden">
        {/* Left: Role Drawer + Phase */}
        <div className="flex items-center gap-2 shrink-0">
          <GameButton
            variant="ikon"
            theme={theme}
            onClick={onOpenMobileCodex}
            className="lg:hidden !min-h-[38px] !min-w-[38px] !p-1.5"
            aria-label="Daftar Peran"
          >
            <Menu className="w-4 h-4" />
          </GameButton>

          <SilumanLogo className="hidden md:block w-8 h-8 shrink-0" />

          <div
            className="flex items-center gap-1 rounded-[3px] px-2 py-1 shrink-0"
            style={{
              border: isLight ? '2px solid var(--garis-kertas)' : '2px solid var(--garis-malam)',
            }}
          >
            <span className="hidden sm:inline-flex">{info.icon}</span>
            <span className="text-[12px] font-mono-ledger font-bold whitespace-nowrap">
              <span className="sm:hidden">H{day}</span>
              <span className="hidden sm:inline">
                H{day}/{maxDays} • {info.label}
              </span>
            </span>
          </div>
        </div>

        {/* Center: Prominent Sisa Kas + Compact Meta */}
        <div className="flex items-center gap-2 min-w-0 justify-end flex-1">
          {showTimer && (
            <div
              className="px-2 py-1 shrink-0 rounded-[3px] font-mono-ledger text-[12px] sm:text-[14px] font-bold flex items-center gap-1"
              style={{
                backgroundColor: isUrgent
                  ? isLight
                    ? 'var(--kertas-bahaya)'
                    : 'var(--malam-bahaya)'
                  : 'transparent',
                border: isUrgent
                  ? '2px solid var(--merah)'
                  : isLight
                  ? '2px solid var(--garis-kertas)'
                  : '2px solid var(--garis-malam)',
                color: isUrgent
                  ? isLight
                    ? 'var(--merah)'
                    : 'var(--teks-bahaya)'
                  : isLight
                  ? 'var(--tinta)'
                  : 'var(--teks-malam)',
              }}
              title={
                phase === 'DAY'
                  ? 'Sisa waktu diskusi'
                  : phase === 'NIGHT'
                  ? 'Batas waktu aksi malam'
                  : 'Batas waktu voting'
              }
            >
              <Clock className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{formatTimer(daySecondsLeft)}</span>
            </div>
          )}

          {ruleMode === 'pro' ? (
            <div
              className="px-2 py-1 shrink-0 rounded-[3px] text-[12px] font-mono-ledger font-bold"
              style={{
                border: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
                color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
              }}
              title="Opini Audit (Mode Pro)"
            >
              {opinion}
            </div>
          ) : (
            <div
              className="px-2 py-1 shrink-0 rounded-[3px] text-[12px] font-mono-ledger font-bold whitespace-nowrap"
              style={{
                border: wrongHigh
                  ? '2px solid var(--merah)'
                  : isLight
                  ? '2px solid var(--garis-kertas)'
                  : '2px solid var(--garis-malam)',
                color: wrongHigh
                  ? isLight
                    ? 'var(--merah)'
                    : 'var(--teks-bahaya)'
                  : isLight
                  ? 'var(--tinta)'
                  : 'var(--teks-malam)',
              }}
              title="Batas salah pecat pegawai jujur"
            >
              <span className="hidden sm:inline">Salah Pecat </span>
              <span className="sm:hidden">Salah </span>
              {wrongFires}/{maxWrongFires}
            </div>
          )}

          {/* Sisa Kas: Most prominent number at the top */}
          <div
            className={`px-2 py-1 shrink-0 rounded-[3px] font-mono-ledger font-bold flex items-baseline gap-1 ${
              cashHit ? 'animate-cash-hit' : ''
            }`}
            style={{
              backgroundColor: cashLow
                ? 'var(--merah)'
                : isLight
                ? 'var(--hijau)'
                : 'var(--kuning)',
              border: '2px solid var(--tinta)',
              color: cashLow
                ? 'var(--putih)'
                : isLight
                ? 'var(--putih)'
                : 'var(--tinta)',
            }}
            title="Sisa Kas Kantor"
          >
            <span className="text-[12px] hidden sm:inline">KAS Rp</span>
            <span className="text-[16px] sm:text-[18px] leading-none whitespace-nowrap">
              {cash}
            </span>
            <span className="text-[12px] leading-none">Jt</span>
          </div>
        </div>

        {/* Right: Icon Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {ruleMode === 'pro' && (
            <GameButton
              variant="ikon"
              theme={theme}
              onClick={onOpenGlossary}
              title="Kamus Audit (Mode Pro)"
              aria-label="Kamus Audit"
              className="!min-h-[38px] !min-w-[38px] !p-1.5"
            >
              <BookOpen className="w-4 h-4" />
            </GameButton>
          )}
          <GameButton
            variant="ikon"
            theme={theme}
            onClick={onToggleMute}
            title={muted ? 'Suara Mati' : 'Suara Aktif'}
            aria-label="Suara"
            className="!min-h-[38px] !min-w-[38px] !p-1.5"
          >
            {muted ? (
              <VolumeX
                className="w-4 h-4"
                style={{ color: isLight ? 'var(--merah)' : 'var(--teks-bahaya)' }}
              />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </GameButton>
        </div>
      </div>

      {/* Crisp Timer Progress Rule */}
      {showTimer && (
        <div
          className="h-1 w-full overflow-hidden"
          style={{
            backgroundColor: isLight ? 'var(--garis-kertas)' : 'var(--garis-malam)',
          }}
        >
          <div
            className="h-full"
            style={{
              width: `${pct}%`,
              backgroundColor: isUrgent ? 'var(--merah)' : 'var(--kuning)',
            }}
          />
        </div>
      )}
    </header>
  );
};
