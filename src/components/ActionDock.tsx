import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  Clock,
  FastForward,
  FileWarning,
  Gavel,
  Moon,
  Send,
  Skull,
  Vote,
} from 'lucide-react';
import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { NON_BLACK_ROLE_IDS, ROLES } from '../data/roles';
import { FraudSchemeId, GameState, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';

interface ActionDockProps {
  state: GameState;
  isLight: boolean;
  isMultiplayer: boolean;
  isRoomHost: boolean;
  hasSubmittedPhaseAction: boolean;
  phaseProgress: { submitted: number; total: number } | null;
  selectedFraudSchemeId: FraudSchemeId | null;
  onSelectFraudScheme: (id: FraudSchemeId) => void;
  onSubmitNightAction: (mutationGuessRole?: RoleId) => void;
  onForceResolveNight: () => void;
  onProceedToDay: () => void;
  onSendChat: (text: string) => void;
  onUseHrdSkorsing: () => void;
  onToggleReadyVote: () => void;
  onSubmitVote: (abstain: boolean) => void;
  onForceResolveVote: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  state,
  isLight,
  isMultiplayer,
  isRoomHost,
  hasSubmittedPhaseAction,
  phaseProgress,
  selectedFraudSchemeId,
  onSelectFraudScheme,
  onSubmitNightAction,
  onForceResolveNight,
  onProceedToDay,
  onSendChat,
  onUseHrdSkorsing,
  onToggleReadyVote,
  onSubmitVote,
  onForceResolveVote,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [useMutation, setUseMutation] = useState(false);
  const [mutationGuessRole, setMutationGuessRole] = useState<RoleId | ''>('');

  useEffect(() => {
    setUseMutation(false);
    setMutationGuessRole('');
  }, [state.day, state.phase]);

  const human = state.players.find((p) => p.id === state.humanPlayerId);
  if (!human || human.roleId === 'hidden') return null;

  const role = ROLES[human.roleId];
  const selectedTarget = state.players.find((p) => p.id === state.selectedTargetId);
  const isPro = state.ruleMode === 'pro';
  const canControlPhase = !isMultiplayer || isRoomHost;
  const isSuspended = state.suspendedPlayerId === human.id;

  const footerCls = `relative z-20 shrink-0 border-t backdrop-blur-md transition-colors ${
    isLight
      ? 'bg-white/95 border-slate-300/90 text-slate-900'
      : 'bg-[#0b0f17]/95 border-slate-800/90 text-slate-100'
  }`;

  // Dead spectator view
  if (!human.isAlive) {
    return (
      <footer className={`${footerCls} p-2.5 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Skull className="w-4 h-4 text-red-500 shrink-0" />
          <span className="truncate font-medium">Kamu sudah keluar (Mode Penonton).</span>
        </div>
        {state.phase === 'NIGHT' && !isMultiplayer && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onSubmitNightAction();
            }}
            className="shrink-0 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Lanjut</span>
          </button>
        )}
        {state.phase === 'MORNING' && canControlPhase && (
          <button
            type="button"
            onClick={onProceedToDay}
            className="shrink-0 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Diskusi
          </button>
        )}
        {state.phase === 'VOTE' && !isMultiplayer && (
          <button
            type="button"
            onClick={() => onSubmitVote(true)}
            className="shrink-0 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            Lihat Hasil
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
              Menunggu pemain lain{' '}
              {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
            </span>
          </div>
          {isRoomHost && (
            <button
              type="button"
              onClick={onForceResolveNight}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              Lanjut Paksa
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
              onClick={() => onSubmitNightAction()}
              className="w-full py-2.5 rounded-md bg-red-600 hover:bg-red-500 text-white font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Moon className="w-4 h-4" />
              <span>BOBOL KAS (-Rp 250 Jt)</span>
            </button>
          </footer>
        );
      }

      const chosenScheme = FRAUD_SCHEME_LIST.find((s) => s.id === selectedFraudSchemeId);
      return (
        <footer className={`${footerCls} p-2.5 space-y-2`}>
          <div className="flex items-center gap-1.5 overflow-x-auto ledger-scroll pb-0.5">
            {FRAUD_SCHEME_LIST.map((scheme) => {
              const active = selectedFraudSchemeId === scheme.id;
              return (
                <button
                  key={scheme.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectFraudScheme(scheme.id);
                  }}
                  className={`shrink-0 px-2.5 py-1.5 rounded border text-left transition cursor-pointer ${
                    active
                      ? 'bg-red-950/90 border-red-500 text-red-100'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-[11px] font-heading font-bold">{scheme.name}</div>
                  <div className="text-[10px] font-mono-ledger text-red-400">
                    -Rp {scheme.cashLoss} Jt
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={!chosenScheme}
            onClick={() => onSubmitNightAction()}
            className="w-full py-2 rounded-md bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Moon className="w-4 h-4" />
            <span>
              {chosenScheme ? `BOBOL KAS: ${chosenScheme.name.toUpperCase()}` : 'PILIH MODUS BOBOL KAS'}
            </span>
          </button>
        </footer>
      );
    }

    if (!role.needsNightTarget) {
      return (
        <footer className={`${footerCls} p-2.5`}>
          <button
            type="button"
            onClick={() => onSubmitNightAction()}
            className="w-full py-2.5 rounded-md bg-violet-600 hover:bg-violet-500 text-white font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Moon className="w-4 h-4" />
            <span>{isMultiplayer ? 'SIAP LANJUT KE PAGI' : 'LANJUT KE PAGI'}</span>
          </button>
        </footer>
      );
    }

    // Orang Dalam: optional Surat Mutasi Palsu from Night 2 onward (1x per game)
    const canOfferMutation =
      human.roleId === 'orang_dalam' &&
      state.day >= 2 &&
      !state.orangDalamMutationUsed;

    const deadRoles = new Set<RoleId>(
      state.players
        .filter((p) => !p.isAlive && p.roleId !== 'hidden')
        .map((p) => p.roleId as RoleId)
    );

    const mutationReady = !useMutation || Boolean(mutationGuessRole);

    return (
      <footer className={`${footerCls} p-2.5 space-y-2`}>
        {canOfferMutation && (
          <div className="rounded-md border border-red-800/70 bg-red-950/35 px-2.5 py-1.5 space-y-1.5">
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-heading font-bold text-red-200">
                <FileWarning className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>Surat Mutasi Palsu (1x • Tebak Jabatan Target)</span>
              </span>
              <input
                type="checkbox"
                checked={useMutation}
                onChange={(e) => {
                  soundEngine.playClick();
                  setUseMutation(e.target.checked);
                  if (!e.target.checked) setMutationGuessRole('');
                }}
                className="accent-red-500 w-4 h-4 cursor-pointer"
              />
            </label>
            {useMutation && (
              <div className="flex items-center gap-1 overflow-x-auto ledger-scroll pb-0.5">
                {NON_BLACK_ROLE_IDS.map((rid) => {
                  const rDef = ROLES[rid];
                  const isDead = deadRoles.has(rid);
                  const active = mutationGuessRole === rid;
                  return (
                    <button
                      key={rid}
                      type="button"
                      disabled={isDead}
                      onClick={() => {
                        soundEngine.playClick();
                        setMutationGuessRole(rid);
                      }}
                      className={`shrink-0 px-2 py-1 rounded border text-[10px] font-heading font-bold transition cursor-pointer ${
                        isDead
                          ? 'bg-slate-900/50 border-slate-800 text-slate-600 line-through cursor-not-allowed'
                          : active
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-red-500'
                      }`}
                    >
                      {rDef.shortName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!selectedTarget || !mutationReady}
          onClick={() =>
            onSubmitNightAction(
              canOfferMutation && useMutation && mutationGuessRole
                ? (mutationGuessRole as RoleId)
                : undefined
            )
          }
          className={`w-full py-2.5 rounded-md disabled:bg-slate-800 disabled:text-slate-500 font-heading font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition ${
            canOfferMutation && useMutation
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
          }`}
        >
          <Moon className="w-4 h-4" />
          <span>
            {selectedTarget
              ? canOfferMutation && useMutation && mutationGuessRole
                ? `MUTASI #${selectedTarget.seat} SEBAGAI ${ROLES[mutationGuessRole as RoleId].shortName.toUpperCase()}`
                : `${human.roleId === 'orang_dalam' ? 'TANDAI TARGET' : role.abilityName.toUpperCase()} → #${selectedTarget.seat} ${selectedTarget.name
                    .replace(' (Bot)', '')
                    .toUpperCase()}`
              : `TAP 1 ORANG (${human.roleId === 'orang_dalam' ? 'Tandai Target' : role.abilityName})`}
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
    const canHrdSkorsing =
      human.roleId === 'hrd_kepatuhan' && !state.hrdSkorsingUsed;

    const eligibleHumans = state.players.filter(
      (p) => p.isAlive && p.isHuman && p.id !== state.suspendedPlayerId
    );
    const eligibleIds = new Set(eligibleHumans.map((p) => p.id));
    const readyIds = (state.readyToVoteIds ?? []).filter((id) => eligibleIds.has(id));
    const isReady = readyIds.includes(human.id);
    const needed = Math.floor(Math.max(1, eligibleHumans.length) / 2) + 1;

    const handleSend = (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatInput.trim()) return;
      onSendChat(chatInput);
      setChatInput('');
    };

    const quickFillTarget = () => {
      if (!selectedTarget) return;
      soundEngine.playClick();
      const tag = `#${selectedTarget.seat} `;
      setChatInput((prev) => (prev.startsWith(tag) ? prev : `${tag}${prev}`));
    };

    return (
      <footer className={`${footerCls} p-2 space-y-1.5`}>
        <div className="flex items-center gap-1.5 overflow-x-auto ledger-scroll">
          {selectedTarget && (
            <button
              type="button"
              onClick={quickFillTarget}
              className="shrink-0 px-2 py-1 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 text-[11px] font-mono-ledger font-bold text-amber-900 cursor-pointer transition"
            >
              Mention #{selectedTarget.seat}
            </button>
          )}

          {canHrdSkorsing && (
            <button
              type="button"
              disabled={!selectedTarget}
              onClick={onUseHrdSkorsing}
              className="shrink-0 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-heading font-bold flex items-center gap-1 cursor-pointer transition"
              title="Sekali per game: target tidak bisa ikut voting hari ini"
            >
              <Ban className="w-3 h-3" />
              <span>
                {selectedTarget ? `Skors #${selectedTarget.seat}` : 'Skorsing (tap 1 orang)'}
              </span>
            </button>
          )}

          {isSuspended ? (
            <span className="ml-auto shrink-0 px-2 py-1 rounded-md bg-amber-100 border border-amber-300 text-[11px] font-mono-ledger font-bold text-amber-900 flex items-center gap-1">
              <Ban className="w-3 h-3" />
              <span>Diskors hari ini</span>
            </span>
          ) : (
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
                {eligibleHumans.length <= 1
                  ? 'Siap Vote'
                  : `Siap Vote (${readyIds.length}/${needed})`}
              </span>
            </button>
          )}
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
  if (isSuspended) {
    return (
      <footer className={`${footerCls} p-2.5 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
          <Ban className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Kamu sedang diskors hari ini dan tidak bisa ikut voting.</span>
        </div>
        {!isMultiplayer ? (
          <button
            type="button"
            onClick={() => onSubmitVote(true)}
            className="shrink-0 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-heading font-bold text-xs cursor-pointer"
          >
            Lanjutkan Voting
          </button>
        ) : isRoomHost ? (
          <button
            type="button"
            onClick={onForceResolveVote}
            className="shrink-0 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-white cursor-pointer"
          >
            Selesaikan
          </button>
        ) : null}
      </footer>
    );
  }

  if (isMultiplayer && hasSubmittedPhaseAction) {
    return (
      <footer className={`${footerCls} p-3 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 text-xs font-mono-ledger font-bold text-amber-800">
          <Clock className="w-4 h-4 animate-pulse" />
          <span>
            Suara masuk {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
          </span>
        </div>
        {isRoomHost && (
          <button
            type="button"
            onClick={onForceResolveVote}
            className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-[11px] font-bold text-white cursor-pointer"
          >
            Selesaikan
          </button>
        )}
      </footer>
    );
  }

  return (
    <footer className={`${footerCls} p-2.5 flex items-center gap-2`}>
      <button
        type="button"
        onClick={() => onSubmitVote(true)}
        className="px-3.5 py-2.5 rounded-md bg-slate-200 hover:bg-slate-300 border border-slate-300 text-slate-800 font-heading font-bold text-xs cursor-pointer transition"
      >
        LEWATI
      </button>
      <button
        type="button"
        disabled={!selectedTarget}
        onClick={() => onSubmitVote(false)}
        className="flex-1 py-2.5 rounded-md bg-red-600 hover:bg-red-500 disabled:bg-slate-200 disabled:text-slate-400 text-white font-heading font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer transition shadow-sm"
      >
        <Gavel className="w-4 h-4" />
        <span>
          {selectedTarget
            ? `PECAT #${selectedTarget.seat} ${selectedTarget.name.replace(' (Bot)', '').toUpperCase()}`
            : 'TAP 1 ORANG UNTUK DIPECAT'}
        </span>
      </button>
    </footer>
  );
};
