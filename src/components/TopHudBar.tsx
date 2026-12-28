import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Clock, Coins, Flag, Gavel, Menu, Moon, Sun, Sunrise, Volume2, VolumeX } from 'lucide-react';
import { AuditOpinion, GamePhase } from '../types/game';
import { SilumanLogo } from './BrandIcons';

interface TopHudBarProps {
  day: number;
  maxDays: number;
  phase: GamePhase;
  opinion: AuditOpinion;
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
      return { label: 'MALAM', icon: <Moon className="w-3.5 h-3.5 text-indigo-300" />, cls: 'text-indigo-200 border-indigo-500/40 bg-indigo-950/50' };
    case 'MORNING':
      return { label: 'MEMO', icon: <Sunrise className="w-3.5 h-3.5 text-amber-400" />, cls: 'text-amber-300 border-amber-500/40 bg-amber-950/50' };
    case 'DAY':
      return { label: 'SIDANG', icon: <Sun className="w-3.5 h-3.5 text-amber-300" />, cls: 'text-amber-200 border-amber-500/40 bg-amber-950/40' };
    case 'VOTE':
      return { label: 'VOTING', icon: <Gavel className="w-3.5 h-3.5 text-red-400" />, cls: 'text-red-300 border-red-500/50 bg-red-950/50' };
    default:
      return { label: 'SELESAI', icon: <Flag className="w-3.5 h-3.5 text-emerald-400" />, cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/50' };
  }
}

function getOpinionStyle(opinion: AuditOpinion): string {
  switch (opinion) {
    case 'WTP':
      return 'bg-emerald-950/70 text-emerald-300 border-emerald-600/60';
    case 'WDP':
      return 'bg-amber-950/70 text-amber-300 border-amber-600/60';
    case 'WDP-':
      return 'bg-orange-950/70 text-orange-300 border-orange-600/60';
    case 'PAILIT':
      return 'bg-red-950/80 text-red-300 border-red-600';
  }
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  day,
  maxDays,
  phase,
  opinion,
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
      <div className="px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2">
        {/* Left: Codex + Brand + Phase */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileCodex}
            className="lg:hidden p-1.5 rounded-md bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Codex"
          >
            <Menu className="w-4 h-4" />
          </button>

          <SilumanLogo className="hidden sm:block w-7 h-7 shrink-0" />

          <div className={`flex items-center gap-1.5 rounded-md border px-2 py-1 ${info.cls}`}>
            {info.icon}
            <span className="text-[11px] font-mono-ledger font-bold tracking-wide">
              H{day}/{maxDays} • {info.label}
            </span>
          </div>
        </div>

        {/* Center: Countdown (DAY) + Opinion + Cash */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {showTimer && (
            <div
              className={`px-2.5 py-1 rounded-md border font-mono-ledger text-xs font-bold flex items-center gap-1.5 transition ${
                isUrgent
                  ? 'bg-red-950/90 border-red-500 text-red-200 animate-urgent-tick'
                  : 'bg-amber-950/60 border-amber-600/70 text-amber-300'
              }`}
              title="Countdown Sidang menuju Voting"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimer(daySecondsLeft)}</span>
            </div>
          )}

          <div
            className={`px-2 py-1 rounded-md border text-[11px] font-mono-ledger font-bold ${getOpinionStyle(
              opinion
            )}`}
            title="Opini Audit"
          >
            {opinion}
          </div>

          <div
            className={`px-2 py-1 rounded-md border text-[11px] font-mono-ledger font-bold flex items-center gap-1 ${
              cash <= 300
                ? 'bg-red-950/60 text-red-300 border-red-700/80'
                : 'bg-slate-900/80 text-amber-300 border-slate-700/80'
            } ${cashHit ? 'animate-cash-hit' : ''}`}
            title="Sisa Kas Perusahaan"
          >
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>{cash} Jt</span>
          </div>
        </div>

        {/* Right: Compact Icon Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenGlossary}
            className="p-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-amber-400 cursor-pointer transition"
            title="Glosarium"
            aria-label="Glosarium"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded-md bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer transition"
            title={muted ? 'Suara Mati' : 'Suara Aktif'}
            aria-label="Toggle Audio"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Sleek Countdown Progress Bar during DAY */}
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
