import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Clock,
  Coins,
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
  daySecondsLeft: number | null;
  dayTotalSeconds: number;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onOpenMobileCodex: () => void;
}

function getPhaseInfo(phase: GamePhase) {
  switch (phase) {
    case 'NIGHT':
      return {
        label: 'MALAM',
        icon: <Moon className="w-3.5 h-3.5 text-indigo-300" />,
        cls: 'text-indigo-200 border-indigo-500/40 bg-indigo-950/50',
      };
    case 'MORNING':
      return {
        label: 'PAGI',
        icon: <Sunrise className="w-3.5 h-3.5 text-amber-400" />,
        cls: 'text-amber-300 border-amber-500/40 bg-amber-950/50',
      };
    case 'DAY':
      return {
        label: 'DISKUSI',
        icon: <Sun className="w-3.5 h-3.5 text-amber-300" />,
        cls: 'text-amber-200 border-amber-500/40 bg-amber-950/40',
      };
    case 'VOTE':
      return {
        label: 'VOTING',
        icon: <Gavel className="w-3.5 h-3.5 text-red-400" />,
        cls: 'text-red-300 border-red-500/50 bg-red-950/50',
      };
    default:
      return {
        label: 'SELESAI',
        icon: <Flag className="w-3.5 h-3.5 text-emerald-400" />,
        cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50',
      };
  }
}

function getOpinionStyle(opinion: AuditOpinion): string {
  switch (opinion) {
    case 'WTP':
      return 'bg-emerald-950/70 text-emerald-300 border-emerald-600/60';
    case 'WDP':
      return 'bg-amber-950/70 text-amber-300 border-amber-600/60';
    case 'TW':
      return 'bg-orange-950/70 text-orange-300 border-orange-600/60';
    case 'TMP':
      return 'bg-red-950/80 text-red-300 border-red-600';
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
      const t = window.setTimeout(() => setCashHit(false), 600);
      prevCashRef.current = cash;
      return () => window.clearTimeout(t);
    }
    prevCashRef.current = cash;
  }, [cash]);

  const info = getPhaseInfo(phase);
  const showTimer = phase === 'DAY' && daySecondsLeft !== null;
  const pct = showTimer ? Math.max(0, Math.min(100, (daySecondsLeft / dayTotalSeconds) * 100)) : 0;
  const isUrgent = showTimer && daySecondsLeft <= 5;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <header className="relative z-10 shrink-0 bg-[#0d1118]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="px-2 sm:px-4 py-2 flex items-center justify-between gap-1.5">
        {/* Left: Role List + Brand + Phase */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileCodex}
            className="lg:hidden p-1.5 rounded-md bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Daftar Peran"
          >
            <Menu className="w-4 h-4" />
          </button>

          <SilumanLogo className="hidden md:block w-7 h-7 shrink-0" />

          <div className={`flex items-center gap-1 rounded-md border px-1.5 sm:px-2 py-1 shrink-0 ${info.cls}`}>
            {info.icon}
            <span className="text-[11px] font-mono-ledger font-bold tracking-wide whitespace-nowrap">
              H{day}/{maxDays} • {info.label}
            </span>
          </div>
        </div>

        {/* Center: Countdown (DAY) + Wrong Fires / Opinion + Cash */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 justify-end flex-1">
          {showTimer && (
            <div
              className={`px-1.5 sm:px-2.5 py-1 shrink-0 rounded-md border font-mono-ledger text-xs font-bold flex items-center gap-1.5 transition ${
                isUrgent
                  ? 'bg-red-950/90 border-red-500 text-red-200 animate-urgent-tick'
                  : 'bg-amber-950/60 border-amber-600/70 text-amber-300'
              }`}
              title="Sisa waktu diskusi"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{formatTimer(daySecondsLeft)}</span>
            </div>
          )}

          {ruleMode === 'pro' ? (
            <div
              className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold ${getOpinionStyle(
                opinion
              )}`}
              title="Opini Audit (Mode Pro)"
            >
              {opinion}
            </div>
          ) : (
            <div
              className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold flex items-center gap-1 ${
                wrongFires >= 2
                  ? 'bg-red-950/75 text-red-300 border-red-600/80'
                  : wrongFires === 1
                  ? 'bg-amber-950/70 text-amber-300 border-amber-600/60'
                  : 'bg-slate-900/80 text-slate-300 border-slate-700/80'
              }`}
              title="Batas salah pecat pegawai jujur"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap"><span className="hidden sm:inline">Salah Pecat </span><span className="sm:hidden">Salah </span>{wrongFires}/{maxWrongFires}</span>
            </div>
          )}

          <div
            className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold flex items-center gap-1 ${
              cash <= 300
                ? 'bg-red-950/60 text-red-300 border-red-700/80'
                : 'bg-slate-900/80 text-amber-300 border-slate-700/80'
            } ${cashHit ? 'animate-cash-hit' : ''}`}
            title="Sisa Kas Kantor"
          >
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap"><span className="hidden sm:inline">Rp </span>{cash} Jt</span>
          </div>
        </div>

        {/* Right: Compact Icon Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {ruleMode === 'pro' && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className="p-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-amber-400 cursor-pointer transition"
              title="Kamus Audit (Mode Pro)"
              aria-label="Kamus Audit"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer transition"
            title={muted ? 'Suara Mati' : 'Suara Aktif'}
            aria-label="Suara"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Countdown Progress Bar during DAY */}
      {showTimer && (
        <div className="h-1 w-full bg-slate-900 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              isUrgent ? 'bg-red-500' : 'bg-amber-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </header>
  );
};
