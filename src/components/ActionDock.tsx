import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Eye,
  FastForward,
  Moon,
  Send,
  UserX,
  Vote,
} from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import { FraudSchemeId, GameState, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';

interface ActionDockProps {
  state: GameState;
  isMultiplayer: boolean;
  isHost: boolean;
  isLight: boolean;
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
  onToggleReadyVote: () => void;
  onSubmitVote: (abstain: boolean) => void;
  onForceResolveVote: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  isMultiplayer,
  isHost,
  isLight,
  hasSubmittedPhaseAction,
  phaseProgress,
  selectedFraudSchemeId,
  onSelectFraudScheme,
  onSubmitNightAction,
  onForceResolveNight,
  onProceedToDay,
  onSendChat,
  onUseHrdSidak,
  onToggleReadyVote,
  onSubmitVote,
  onForceResolveVote,
}) => {
  const [chatInput, setChatInput] = useState('');
  const human = state.players.find((p) => p.id === state.humanPlayerId)!;
  const role = ROLES[human.roleId as RoleId];
  const selectedTarget = state.players.find((p) => p.id === state.selectedTargetId);
  const canControlPhase = !isMultiplayer || isHost;
  const isPro = state.ruleMode === 'pro';

  const footerCls = isLight
    ? 'relative z-20 shrink-0 bg-white/95 backdrop-blur-md border-t border-slate-200 text-slate-900'
    : 'relative z-20 shrink-0 bg-[#0d1118]/95 backdrop-blur-md border-t border-slate-800/80 text-slate-100';

  if (!human.isAlive && state.phase !== 'GAME_OVER') {
    return (
      <footer className={`${footerCls} p-2.5 flex items-center justify-between gap-2`}>
        <span className={`text-xs font-mono-ledger font-bold ${isLight ? 'text-red-700' : 'text-red-400'}`}>
          DIPECAT • Mode Penonton
        </span>
        {canControlPhase && state.phase === 'NIGHT' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveNight : onSubmitNightAction}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
          >
            Lanjut Malam
          </button>
        )}
        {canControlPhase && state.phase === 'MORNING' && (
          <button
            type="button"
            onClick={onProceedToDay}
            className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Mulai Diskusi
          </button>
        )}
        {canControlPhase && state.phase === 'VOTE' && (
          <button
            type="button"
            onClick={isMultiplayer ? onForceResolveVote : () => onSubmitVote(true)}
            className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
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
        <footer className={`${footerCls} p-3 flex items-center justify-between gap-2`}>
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
          <footer className={`${footerCls} p-2.5`}>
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
        <footer className={`${footerCls} p-2.5 space-y-2`}>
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

    // C1: Roles with no night target and no fraud scheme (e.g. Konsultan Licik) can pass immediately
    if (!role.needsNightTarget) {
      return (
        <footer className={`${footerCls} p-2.5`}>
          <button
            type="button"
            onClick={onSubmitNightAction}
            className="w-full py-2.5 rounded-md bg-violet-600 hover:bg-violet-500 text-white font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Moon className="w-4 h-4" />
            <span>LANJUT KE PAGI</span>
          </button>
        </footer>
      );
    }

    return (
      <footer className={`${footerCls} p-2.5`}>
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={onSubmitNightAction}
          className="w-full py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <Moon className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `${role.abilityName.toUpperCase()} → #${selectedTarget.seat} ${selectedTarget.name
                  .replace(' (Bot)', '')
                  .toUpperCase()}`
              : `TAP 1 ORANG (${role.abilityName})`}
          </span>
        </button>
      </footer>
    );
  }

  if (state.phase === 'MORNING') {
    if (!canControlPhase) {
      return (
        <footer className={`${footerCls} p-3 text-center text-xs font-mono-ledger font-bold text-amber-700`}>
          Menunggu Host memulai diskusi...
        </footer>
      );
    }
    return (
      <footer className={`${footerCls} p-2.5`}>
        <button
          type="button"
          onClick={onProceedToDay}
          className="w-full py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-heading font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
        >
          <span>MULAI DISKUSI</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </footer>
    );
  }

  if (state.phase === 'DAY') {
    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      onSendChat(chatInput.trim());
      setChatInput('');
    };

    const insertSeatMention = (seat: number) => {
      soundEngine.playClick();
      setChatInput((prev) => `${prev ? `${prev.trimEnd()} ` : ''}#${seat} `);
    };

    const canSidak =
      human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && Boolean(selectedTarget);

    const aliveHumans = state.players.filter((p) => p.isAlive && p.isHuman);
    const readyIds = state.readyToVoteIds ?? [];
    const needed = Math.floor(aliveHumans.length / 2) + 1;
    const isReady = readyIds.includes(human.id);

    return (
      <footer className={`${footerCls} p-2 sm:p-2.5 space-y-1.5`}>
        {/* Fast Wolvesville Quick-Chat + #Seat mention + Siap Vote (>50% majority) */}
        <div className="flex items-center gap-1.5 overflow-x-auto ledger-scroll">
          {selectedTarget ? (
            <>
              <button
                type="button"
                onClick={() => insertSeatMention(selectedTarget.seat)}
                className="shrink-0 px-2 py-1 rounded-md bg-slate-900 text-white font-mono-ledger text-[11px] font-bold cursor-pointer"
                title="Masukkan nomor kursi ke chat"
              >
                +#{selectedTarget.seat}
              </button>
              <button
                type="button"
                onClick={() => onSendChat(`#${selectedTarget.seat} aman`)}
                className="shrink-0 px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[11px] font-heading font-bold text-emerald-800 cursor-pointer"
              >
                #{selectedTarget.seat} aman
              </button>
              <button
                type="button"
                onClick={() => onSendChat(`#${selectedTarget.seat} sus`)}
                className="shrink-0 px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-300 text-[11px] font-heading font-bold text-rose-800 cursor-pointer"
              >
                #{selectedTarget.seat} sus
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onSendChat('Aku bersih!')}
              className="shrink-0 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[11px] font-heading font-bold text-emerald-800 cursor-pointer"
            >
              Aku bersih
            </button>
          )}

          {human.roleId === 'hrd_kepatuhan' && !state.hrdSidakUsed && (
            <button
              type="button"
              disabled={!canSidak}
              onClick={onUseHrdSidak}
              className="shrink-0 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 text-[11px] font-heading font-bold flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>{selectedTarget ? `Absen #${selectedTarget.seat}` : 'Cek Absen'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onToggleReadyVote();
            }}
            className={`ml-auto shrink-0 px-2.5 py-1 rounded-md border text-[11px] font-heading font-bold flex items-center gap-1 cursor-pointer transition ${
              isReady
                ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                : 'bg-red-600 hover:bg-red-500 border-red-700 text-white shadow-xs'
            }`}
          >
            {isReady ? <Check className="w-3 h-3" /> : <Vote className="w-3 h-3" />}
            <span>
              {aliveHumans.length <= 1
                ? 'Siap Vote'
                : `Siap Vote (${readyIds.length}/${needed})`}
            </span>
          </button>
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-1.5">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ketik pesan (mis. #3 sus, #5 aman)..."
            className="flex-1 px-3 py-2 rounded-md bg-slate-100 border border-slate-300 text-xs sm:text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 focus:bg-white"
          />
          <button
            type="submit"
            className="p-2 sm:px-3.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-heading font-bold text-xs flex items-center gap-1 cursor-pointer transition"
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
      <footer className={`${footerCls} p-3 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 text-xs font-mono-ledger font-bold text-amber-800">
          <Clock className="w-4 h-4 animate-pulse" />
          <span>
            Suara masuk {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
          </span>
        </div>
        {isHost && (
          <button
            type="button"
            onClick={onForceResolveVote}
            className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Hitung</span>
          </button>
        )}
      </footer>
    );
  }

  return (
    <footer className={`${footerCls} p-2.5`}>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={!selectedTarget}
          onClick={() => onSubmitVote(false)}
          className="col-span-2 py-2.5 rounded-md bg-red-600 hover:bg-red-500 disabled:bg-slate-200 disabled:text-slate-400 text-white font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition shadow-xs"
        >
          <UserX className="w-4 h-4" />
          <span>
            {selectedTarget
              ? `PECAT #${selectedTarget.seat} ${selectedTarget.name.replace(' (Bot)', '').toUpperCase()}`
              : 'TAP TARGET PECAT'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSubmitVote(true)}
          className="py-2.5 rounded-md bg-slate-200 hover:bg-slate-300 border border-slate-300 text-slate-800 font-heading font-bold text-xs sm:text-sm cursor-pointer transition"
        >
          LEWATI
        </button>
      </div>
    </footer>
  );
};
