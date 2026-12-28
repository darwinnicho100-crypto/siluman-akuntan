import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Eye,
  FastForward,
  Moon,
  Send,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import { FraudSchemeId, GameState } from '../types/game';
import { soundEngine } from '../utils/sound';

interface ActionDockProps {
  state: GameState;
  isMultiplayer: boolean;
  isHost: boolean;
  hasSubmittedPhaseAction: boolean;
  phaseProgress: { submitted: number; total: number } | null;
  daySecondsLeft: number | null;
  selectedFraudSchemeId: FraudSchemeId | null;
  onSelectFraudScheme: (id: FraudSchemeId) => void;
  onSubmitNightAction: () => void;
  onForceResolveNight: () => void;
  onProceedToDay: () => void;
  onSendChat: (text: string) => void;
  onUseHrdSidak: () => void;
  onSubmitVote: (abstain: boolean) => void;
  onForceResolveVote: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  isMultiplayer,
  isHost,
  hasSubmittedPhaseAction,
  phaseProgress,
  daySecondsLeft,
  selectedFraudSchemeId,
  onSelectFraudScheme,
  onSubmitNightAction,
  onForceResolveNight,
  onProceedToDay,
  onSendChat,
  onUseHrdSidak,
  onSubmitVote,
  onForceResolveVote,
}) => {
  const [chatInput, setChatInput] = useState('');
  const human = state.players.find((p) => p.id === state.humanPlayerId)!;
  const role = ROLES[human.roleId];
  const selectedTarget = state.players.find((p) => p.id === state.selectedTargetId);
  const canControlPhase = !isMultiplayer || isHost;
  const isPro = state.ruleMode === 'pro';

  if (!human.isAlive && state.phase !== 'GAME_OVER') {
    return (
      <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-3 flex items-center justify-between gap-2">
        <span className="text-xs font-mono-ledger text-red-400">DIPECAT • Mode Penonton</span>
        {canControlPhase && state.phase === 'NIGHT' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveNight : onSubmitNightAction}
            className="px-3 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-xs font-bold text-white cursor-pointer"
          >
            Lanjut Malam
          </button>
        )}
        {canControlPhase && state.phase === 'MORNING' && (
          <button
            type="button"
            onClick={onProceedToDay}
            className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Mulai Diskusi
          </button>
        )}
        {canControlPhase && state.phase === 'VOTE' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveVote : () => onSubmitVote(true)}
            className="px-3 py-1.5 rounded-md bg-red-700 hover:bg-red-600 text-xs font-bold text-white cursor-pointer"
          >
            Hitung Suara
          </button>
        )}
      </footer>
    );
  }

  if (state.phase === 'NIGHT') {
    if (isMultiplayer && hasSubmittedPhaseAction) {
      return (
        <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono-ledger text-amber-300">
            <Clock className="w-4 h-4 animate-pulse" />
            <span>
              Aksi terkirim {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
            </span>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={onForceResolveNight}
              className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-amber-400" />
              <span>Lanjut</span>
            </button>
          )}
        </footer>
      );
    }

    if (role.choosesFraudScheme) {
      if (!isPro) {
        return (
          <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5">
            <button
              type="button"
              onClick={onSubmitNightAction}
              className="w-full py-2.5 rounded-md bg-red-700 hover:bg-red-600 text-white font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Moon className="w-4 h-4" />
              <span>BOBOL KAS (-Rp 250 Jt)</span>
            </button>
          </footer>
        );
      }

      return (
        <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {FRAUD_SCHEME_LIST.map((s) => {
              const active = selectedFraudSchemeId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectFraudScheme(s.id);
                  }}
                  className={`p-2 rounded-md border text-left transition cursor-pointer ${
                    active
                      ? 'bg-red-950/75 border-red-500 text-red-100'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-heading text-[11px] font-bold truncate">{s.name}</div>
                  <div className="text-[10px] font-mono-ledger text-red-400">-Rp {s.cashLoss} Jt</div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={!selectedFraudSchemeId}
            onClick={onSubmitNightAction}
            className="w-full py-2.5 rounded-md bg-red-700 hover:bg-red-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-bold text-xs tracking-wider cursor-pointer transition"
          >
            {selectedFraudSchemeId ? 'BOBOL KAS SEKARANG' : 'PILIH SKEMA CURANG'}
          </button>
        </footer>
      );
    }

    return (
      <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5">
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={onSubmitNightAction}
          className="w-full py-2.5 rounded-md bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <Moon className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `${role.abilityName.toUpperCase()} → ${selectedTarget.name.replace(' (Bot)', '').toUpperCase()}`
              : `PILIH 1 ORANG (${role.abilityName})`}
          </span>
        </button>
      </footer>
    );
  }

  if (state.phase === 'MORNING') {
    if (!canControlPhase) {
      return (
        <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-3 text-center text-xs font-mono-ledger text-amber-300">
          Menunggu Host memulai diskusi...
        </footer>
      );
    }
    return (
      <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5">
        <button
          type="button"
          onClick={onProceedToDay}
          className="w-full py-2.5 rounded-md bg-amber-600 hover:bg-amber-500 text-slate-950 font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <span>MULAI DISKUSI</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    );
  }

  if (state.phase === 'DAY') {
    const chain = state.currentMemo?.divisionChain.join(', ') ?? '3 Divisi';
    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      onSendChat(chatInput.trim());
      setChatInput('');
    };

    const canSidak =
      human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && Boolean(selectedTarget);

    return (
      <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onSendChat(
                isPro
                  ? `Aku bersih. Cek rantai ${chain}.`
                  : 'Aku bersih, bukan koruptor!'
              )
            }
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-heading font-semibold text-emerald-300 cursor-pointer"
          >
            Aku Bersih
          </button>
          <button
            type="button"
            onClick={() =>
              onSendChat(
                selectedTarget
                  ? `Aku curiga ${selectedTarget.name.replace(' (Bot)', '')}! Coba jelasin!`
                  : 'Siapa yang mencurigakan hari ini?'
              )
            }
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-heading font-semibold text-red-300 cursor-pointer"
          >
            {selectedTarget ? `Tuduh ${selectedTarget.name.replace(' (Bot)', '')}` : 'Tuduh'}
          </button>
          <button
            type="button"
            onClick={() => onSendChat('Hati-hati, bisa jadi ada yang kena fitnah!')}
            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-heading font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3 h-3" />
            <span>Awas Fitnah</span>
          </button>

          {human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && (
            <button
              type="button"
              disabled={!canSidak}
              onClick={onUseHrdSidak}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-[11px] font-heading font-bold flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>
                {selectedTarget
                  ? `Cek Absen ${selectedTarget.name.replace(' (Bot)', '')}`
                  : 'Cek Absen (1x)'}
              </span>
            </button>
          )}

          <span className="ml-auto text-[11px] font-mono-ledger text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" />
            <span>Voting: {daySecondsLeft ?? 0}d</span>
          </span>
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Tulis pesan..."
            className="flex-1 px-3 py-2 rounded-md bg-slate-950/90 border border-slate-700/80 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="p-2 sm:px-3.5 rounded-md bg-amber-600 hover:bg-amber-500 text-slate-950 font-heading font-bold text-xs flex items-center gap-1 cursor-pointer transition"
            aria-label="Kirim"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </footer>
    );
  }

  // VOTE phase
  if (isMultiplayer && hasSubmittedPhaseAction) {
    return (
      <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono-ledger text-amber-300">
          <Clock className="w-4 h-4 animate-pulse" />
          <span>
            Suara masuk {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
          </span>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onForceResolveVote}
            className="px-3 py-1.5 rounded-md bg-red-700 hover:bg-red-600 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Hitung</span>
          </button>
        )}
      </footer>
    );
  }

  return (
    <footer className="relative z-10 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 p-2.5">
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={() => onSubmitVote(false)}
          className="col-span-2 py-2.5 rounded-md bg-red-700 hover:bg-red-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <UserX className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `PECAT ${selectedTarget.name.replace(' (Bot)', '').toUpperCase()}`
              : 'PILIH TARGET PECAT'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSubmitVote(true)}
          className="py-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-heading font-bold text-xs sm:text-sm cursor-pointer transition"
        >
          LEWATI
        </button>
      </div>
    </footer>
  );
};
