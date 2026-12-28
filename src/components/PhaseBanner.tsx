import React from 'react';
import { Gavel, Moon, Sun, Sunrise } from 'lucide-react';
import { GamePhase } from '../types/game';

interface PhaseBannerProps {
  phase: GamePhase;
  day: number;
  visible: boolean;
}

export const PhaseBanner: React.FC<PhaseBannerProps> = ({ phase, day, visible }) => {
  if (!visible || phase === 'LOBBY' || phase === 'GAME_OVER') return null;

  const config: Record<
    Exclude<GamePhase, 'LOBBY' | 'GAME_OVER'>,
    { title: string; sub: string; icon: React.ReactNode; border: string; glow: string }
  > = {
    NIGHT: {
      title: `MALAM • HARI ${day}`,
      sub: 'JAM POSTING GELAP',
      icon: <Moon className="w-8 h-8 text-indigo-300" />,
      border: 'border-indigo-500/70 bg-[#0b1022]/92',
      glow: 'text-indigo-200',
    },
    MORNING: {
      title: `MEMO AUDIT • HARI ${day}`,
      sub: 'KEBOCORAN TERDETEKSI',
      icon: <Sunrise className="w-8 h-8 text-amber-400" />,
      border: 'border-amber-500/70 bg-[#1c140b]/92',
      glow: 'text-amber-300',
    },
    DAY: {
      title: `SIDANG DEBAT • HARI ${day}`,
      sub: 'HITUNG MUNDUR DIMULAI',
      icon: <Sun className="w-8 h-8 text-amber-300" />,
      border: 'border-amber-500/60 bg-[#121822]/92',
      glow: 'text-amber-200',
    },
    VOTE: {
      title: `SIDANG OPNAME • HARI ${day}`,
      sub: 'TENTUKAN PHK SEKARANG',
      icon: <Gavel className="w-8 h-8 text-red-400" />,
      border: 'border-red-500/80 bg-[#1e0b0e]/92',
      glow: 'text-red-300',
    },
  };

  const c = config[phase];

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-4">
      <div
        className={`animate-phase-banner px-7 py-5 rounded-xl border backdrop-blur-md shadow-2xl flex flex-col items-center gap-2 text-center ${c.border}`}
      >
        {c.icon}
        <div className={`font-display text-xl sm:text-2xl font-extrabold tracking-widest ${c.glow}`}>
          {c.title}
        </div>
        <div className="font-mono-ledger text-[11px] tracking-[0.22em] text-slate-300 uppercase">
          {c.sub}
        </div>
      </div>
    </div>
  );
};
