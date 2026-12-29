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
  isLight: boolean;
  daySecondsLeft: number | null;
  dayTotalSeconds: number;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onOpenMobileCodex: () => void;
}

function getPhaseInfo(phase: GamePhase, isLight: boolean) {
  switch (phase) {
    case 'NIGHT':
      return {
        label: 'MALAM',
        icon: <Moon className="w-3.5 h-3.5 text-indigo-300" />,
        cls: 'text-indigo-200 border-indigo-500/40 bg-indigo-950/60',
      };
    case 'MORNING':
      return {
        label: 'PAGI',
        icon: <Sunrise className="w-3.5 h-3.5 text-amber-600" />,
        cls: isLight
          ? 'text-amber-900 border-amber-300 bg-amber-50'
          : 'text-amber-300 border-amber-500/40 bg-amber-950/50',
      };
    case 'DAY':
      return {
        label: 'DISKUSI',
        icon: <Sun className="w-3.5 h-3.5 text-amber-600" />,
        cls: isLight
          ? 'text-sky-900 border-sky-300 bg-sky-50'
          : 'text-amber-200 border-amber-500/40 bg-amber-950/40',
      };
    case 'VOTE':
      return {
        label: 'VOTING',
        icon: <Gavel className="w-3.5 h-3.5 text-red-600" />,
        cls: isLight
          ? 'text-red-800 border-red-300 bg-red-50'
          : 'text-red-300 border-red-500/50 bg-red-950/50',
      };
    default:
      return {
        label: 'SELESAI',
        icon: <Flag className="w-3.5 h-3.5 text-emerald-600" />,
        cls: isLight
          ? 'text-emerald-900 border-emerald-300 bg-emerald-50'
          : 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50',
      };
  }
}

function getOpinionStyle(opinion: AuditOpinion, isLight: boolean): string {
  if (isLight) {
    switch (opinion) {
      case 'WTP':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300';
      case 'WDP':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case 'TW':
        return 'bg-orange-50 text-orange-900 border-orange-300';
      case 'TMP':
        return 'bg-red-100 text-red-900 border-red-400';
    }
  }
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
      const t = window.setTimeout(() => setCashHit(false), 600);
      prevCashRef.current = cash;
      return () => window.clearTimeout(t);
    }
    prevCashRef.current = cash;
  }, [cash]);

  const info = getPhaseInfo(phase, isLight);
  const showTimer = (phase === 'DAY' || phase === 'NIGHT' || phase === 'VOTE') && daySecondsLeft !== null && dayTotalSeconds > 0;
  const pct = showTimer ? Math.max(0, Math.min(100, (daySecondsLeft / dayTotalSeconds) * 100)) : 0;
  const isUrgent = showTimer && daySecondsLeft <= 10;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <header
      className={`relative z-20 shrink-0 backdrop-blur-md border-b transition-colors ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-900'
          : 'bg-[#0d1118]/92 border-slate-800/80 text-slate-100'
      }`}
    >
      <div className="px-1.5 sm:px-4 py-1.5 flex items-center justify-between gap-1 sm:gap-1.5 overflow-hidden">
        {/* Left: Role Drawer + Phase */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileCodex}
            className={`lg:hidden p-1.5 rounded-md border cursor-pointer transition ${
              isLight
                ? 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:text-white'
            }`}
            aria-label="Daftar Peran"
          >
            <Menu className="w-4 h-4" />
          </button>

          <SilumanLogo className="hidden md:block w-7 h-7 shrink-0" />

          <div className={`flex items-center gap-1 rounded-md border px-1.5 sm:px-2 py-1 shrink-0 ${info.cls}`}>
            <span className="hidden sm:inline-flex">{info.icon}</span>
            <span className="text-[10px] sm:text-[11px] font-mono-ledger font-bold tracking-wide whitespace-nowrap">
              <span className="sm:hidden">H{day}</span>
              <span className="hidden sm:inline">H{day}/{maxDays} • {info.label}</span>
            </span>
          </div>
        </div>

        {/* Center/Right Metrics: Countdown + Wrong Fires / Opinion + Cash */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 justify-end flex-1">
          {showTimer && (
            <div
              className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border font-mono-ledger text-[11px] font-bold flex items-center gap-1 transition ${
                isUrgent
                  ? isLight
                    ? 'bg-red-100 border-red-400 text-red-800 animate-urgent-tick'
                    : 'bg-red-950/90 border-red-500 text-red-200 animate-urgent-tick'
                  : isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-950/60 border-amber-600/70 text-amber-300'
              }`}
              title={phase === "DAY" ? "Sisa waktu diskusi" : phase === "NIGHT" ? "Batas waktu aksi malam" : "Batas waktu voting"}
            >
              <Clock className="hidden sm:block w-3 h-3 shrink-0" />
              <span className="whitespace-nowrap">{formatTimer(daySecondsLeft)}</span>
            </div>
          )}

          {ruleMode === 'pro' ? (
            <div
              className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold ${getOpinionStyle(
                opinion,
                isLight
              )}`}
              title="Opini Audit (Mode Pro)"
            >
              {opinion}
            </div>
          ) : (
            <div
              className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold flex items-center gap-1 ${
                wrongFires >= 2
                  ? isLight
                    ? 'bg-red-100 text-red-800 border-red-300'
                    : 'bg-red-950/75 text-red-300 border-red-600/80'
                  : wrongFires === 1
                  ? isLight
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-amber-950/70 text-amber-300 border-amber-600/60'
                  : isLight
                  ? 'bg-slate-100 text-slate-700 border-slate-300'
                  : 'bg-slate-900/80 text-slate-300 border-slate-700/80'
              }`}
              title="Batas salah pecat pegawai jujur"
            >
              <AlertCircle className="hidden sm:block w-3 h-3 shrink-0" />
              <span className="whitespace-nowrap">
                <span className="hidden sm:inline">Salah Pecat </span>
                <span className="sm:hidden">Salah </span>
                {wrongFires}/{maxWrongFires}
              </span>
            </div>
          )}

          <div
            className={`px-1.5 sm:px-2 py-1 shrink-0 rounded-md border text-[11px] font-mono-ledger font-bold flex items-center gap-1 ${
              cash <= 300
                ? isLight
                  ? 'bg-red-100 text-red-800 border-red-300'
                  : 'bg-red-950/60 text-red-300 border-red-700/80'
                : isLight
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-slate-900/80 text-amber-300 border-slate-700/80'
            } ${cashHit ? 'animate-cash-hit' : ''}`}
            title="Sisa Kas Kantor"
          >
            <Coins className="hidden sm:block w-3 h-3 shrink-0" />
            <span className="whitespace-nowrap">
              <span className="hidden sm:inline">Rp </span>
              {cash} Jt
            </span>
          </div>
        </div>

        {/* Right: Compact Icon Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {ruleMode === 'pro' && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className={`p-1.5 rounded-md border cursor-pointer transition ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                  : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-amber-400'
              }`}
              title="Kamus Audit (Mode Pro)"
              aria-label="Kamus Audit"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className={`p-1.5 rounded-md border cursor-pointer transition ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-slate-300 hover:text-white'
            }`}
            title={muted ? 'Suara Mati' : 'Suara Aktif'}
            aria-label="Suara"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Countdown Progress Bar during DAY */}
      {showTimer && (
        <div className={`h-1 w-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-900'}`}>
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
