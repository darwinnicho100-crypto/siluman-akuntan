import React from 'react';
import { Cloud, Gavel, Moon, Sun } from 'lucide-react';
import { GamePhase } from '../types/game';

interface PhaseBannerProps {
  phase: GamePhase;
  day: number;
  visible: boolean;
}

export const PhaseBanner: React.FC<PhaseBannerProps> = ({ phase, day, visible }) => {
  if (!visible || phase === 'LOBBY' || phase === 'GAME_OVER') return null;

  if (phase === 'MORNING' || phase === 'DAY') {
    const isMorning = phase === 'MORNING';
    return (
      <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-4 overflow-hidden">
        <div className="animate-sun-sweep relative flex flex-col items-center">
          <div className="relative flex items-center justify-center mb-2">
            <Cloud className="animate-cloud-drift w-14 h-14 text-white/90 fill-white/80 -mr-5 mt-5 drop-shadow" />
            <div className="w-20 h-20 rounded-full bg-amber-400/95 shadow-[0_0_50px_rgba(251,191,36,0.8)] flex items-center justify-center border-4 border-amber-200">
              <Sun className="w-11 h-11 text-amber-900" />
            </div>
            <Cloud className="animate-cloud-drift w-12 h-12 text-white/85 fill-white/75 -ml-4 mt-6 drop-shadow" />
          </div>
          <div className="px-6 py-2.5 rounded-xl bg-white/95 border border-amber-300 shadow-xl text-center">
            <div className="font-display text-lg sm:text-xl font-black tracking-widest text-slate-900">
              {isMorning ? `KABAR PAGI • HARI ${day}` : `DISKUSI • HARI ${day}`}
            </div>
            <div className="font-heading text-xs font-semibold text-amber-700">
              {isMorning ? 'Lihat kejadian semalam' : 'Cari siapa pelakunya'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isNight = phase === 'NIGHT';

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-4">
      <div
        className={`animate-phase-banner px-7 py-5 rounded-xl border backdrop-blur-md shadow-2xl flex flex-col items-center gap-2 text-center ${
          isNight
            ? 'border-indigo-500/70 bg-[#0b1022]/94 text-indigo-100'
            : 'border-red-400 bg-white/95 text-slate-900'
        }`}
      >
        {isNight ? (
          <Moon className="w-9 h-9 text-indigo-300" />
        ) : (
          <Gavel className="w-9 h-9 text-red-600" />
        )}
        <div
          className={`font-display text-xl sm:text-2xl font-extrabold tracking-widest ${
            isNight ? 'text-indigo-200' : 'text-red-700'
          }`}
        >
          {isNight ? `MALAM • HARI ${day}` : `VOTING PECAT • HARI ${day}`}
        </div>
        <div
          className={`font-heading text-xs font-semibold ${
            isNight ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {isNight ? 'Pilih aksimu diam-diam' : 'Pilih 1 orang untuk dipecat'}
        </div>
      </div>
    </div>
  );
};
