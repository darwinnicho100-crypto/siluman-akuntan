import React from 'react';
import { BookOpen, Menu, Moon, Sun, Sunrise, Gavel, Volume2, VolumeX, Flag } from 'lucide-react';
import { AuditOpinion, GamePhase } from '../types/game';

interface TopHudBarProps {
  day: number;
  maxDays: number;
  phase: GamePhase;
  opinion: AuditOpinion;
  cash: number;
  muted: boolean;
  onToggleMute: () => void;
  onOpenGlossary: () => void;
  onOpenMobileCodex: () => void;
}

function getPhaseLabel(phase: GamePhase): { label: string; icon: React.ReactNode; color: string } {
  switch (phase) {
    case 'NIGHT':
      return {
        label: 'MALAM',
        icon: <Moon className="w-3.5 h-3.5 text-indigo-300" />,
        color: 'text-indigo-200',
      };
    case 'MORNING':
      return {
        label: 'MEMO PAGI',
        icon: <Sunrise className="w-3.5 h-3.5 text-amber-400" />,
        color: 'text-amber-300',
      };
    case 'DAY':
      return {
        label: 'DEBAT SIANG',
        icon: <Sun className="w-3.5 h-3.5 text-amber-300" />,
        color: 'text-amber-200',
      };
    case 'VOTE':
      return {
        label: 'SIDANG PHK',
        icon: <Gavel className="w-3.5 h-3.5 text-red-400" />,
        color: 'text-red-300',
      };
    default:
      return {
        label: 'TUTUP BUKU',
        icon: <Flag className="w-3.5 h-3.5 text-emerald-400" />,
        color: 'text-emerald-300',
      };
  }
}

function getOpinionStyle(opinion: AuditOpinion): string {
  switch (opinion) {
    case 'WTP':
      return 'bg-emerald-950/70 text-emerald-300 border-emerald-700/70';
    case 'WDP':
      return 'bg-amber-950/70 text-amber-300 border-amber-700/70';
    case 'WDP-':
      return 'bg-orange-950/70 text-orange-300 border-orange-700/70';
    case 'PAILIT':
      return 'bg-red-950/80 text-red-300 border-red-700';
  }
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  day,
  maxDays,
  phase,
  opinion,
  cash,
  muted,
  onToggleMute,
  onOpenGlossary,
  onOpenMobileCodex,
}) => {
  const phaseInfo = getPhaseLabel(phase);

  return (
    <header className="shrink-0 bg-[#11151c] border-b border-[#242e3f] px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2">
      {/* Left: Mobile Codex button + Phase/Day */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileCodex}
          className="lg:hidden p-1.5 rounded bg-[#1a212d] border border-[#2a3446] text-slate-300 hover:text-white cursor-pointer"
          aria-label="Buka Role Codex"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 bg-[#171d27] border border-[#263042] rounded px-2 py-1">
          {phaseInfo.icon}
          <span className={`text-[11px] sm:text-xs font-mono-ledger font-bold truncate ${phaseInfo.color}`}>
            HARI {day}/{maxDays} • {phaseInfo.label}
          </span>
        </div>
      </div>

      {/* Center: Audit Opinion + Cash */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div
          className={`px-2 py-1 rounded border text-[11px] sm:text-xs font-mono-ledger font-bold ${getOpinionStyle(
            opinion
          )}`}
          title="Opini Audit Perusahaan"
        >
          OPINI: {opinion}
        </div>
        <div
          className={`px-2 py-1 rounded border text-[11px] sm:text-xs font-mono-ledger font-bold ${
            cash <= 300
              ? 'bg-red-950/60 text-red-300 border-red-800/70'
              : 'bg-[#171d27] text-amber-300 border-[#2b364a]'
          }`}
          title="Sisa Kas Perusahaan"
        >
          Rp {cash.toLocaleString('id-ID')} Jt
        </div>
      </div>

      {/* Right: Index/Glossary + Mute */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenGlossary}
          className="px-2 py-1.5 rounded bg-[#1a212d] hover:bg-[#232c3b] border border-[#2a3446] text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          title="Buka Index & Glosarium"
        >
          <BookOpen className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Index</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          className="p-1.5 rounded bg-[#1a212d] hover:bg-[#232c3b] border border-[#2a3446] text-slate-300 hover:text-white cursor-pointer"
          title={muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
          aria-label={muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
        >
          {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
