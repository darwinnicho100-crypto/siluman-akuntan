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
import { GameButton } from './GameButton';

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

function getNightActionVerb(roleId: RoleId): string {
  switch (roleId) {
    case 'auditor_internal':
      return 'PERIKSA';
    case 'staff_pajak':
      return 'CEK FAKTUR';
    case 'kasir_utama':
      return 'TAHAN';
    case 'kepala_gudang':
      return 'LINDUNGI';
    case 'orang_dalam':
      return 'TANDAI';
    case 'petugas_pajak_independen':
      return 'TUNJUK';
    default:
      return 'PILIH';
  }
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showStampFlash, setShowStampFlash] = useState(false);

  useEffect(() => {
    setUseMutation(false);
    setMutationGuessRole('');
    setIsSubmitting(false);
  }, [state.day, state.phase, hasSubmittedPhaseAction]);

  const human = state.players.find((p) => p.id === state.humanPlayerId);
  if (!human || human.roleId === 'hidden') return null;

  const role = ROLES[human.roleId];
  const selectedTarget = state.players.find((p) => p.id === state.selectedTargetId);
  const cleanTargetName = selectedTarget
    ? selectedTarget.name.replace(' (Bot)', '').toUpperCase()
    : '';
  const isPro = state.ruleMode === 'pro';
  const canControlPhase = !isMultiplayer || isRoomHost;
  const isSuspended = state.suspendedPlayerId === human.id;
  const theme = isLight ? 'light' : 'dark';

  const footerStyle: React.CSSProperties = isLight
    ? {
        backgroundColor: 'var(--kertas)',
        borderTop: '2px solid var(--tinta)',
        color: 'var(--tinta)',
      }
    : {
        backgroundColor: 'var(--panel-malam)',
        borderTop: '2px solid var(--garis-malam)',
        color: 'var(--teks-malam)',
      };

  const triggerNightSubmit = (guessRole?: RoleId) => {
    if (isSubmitting) return;
    soundEngine.playClick();
    setIsSubmitting(true);
    onSubmitNightAction(guessRole);
    window.setTimeout(() => setIsSubmitting(false), 300);
  };

  const triggerVoteSubmit = (abstain: boolean) => {
    if (isSubmitting) return;
    soundEngine.playClick();
    setIsSubmitting(true);
    if (!abstain) {
      setShowStampFlash(true);
      window.setTimeout(() => setShowStampFlash(false), 280);
    }
    onSubmitVote(abstain);
    window.setTimeout(() => setIsSubmitting(false), 300);
  };

  const stampOverlay = showStampFlash ? (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center"
      aria-hidden="true"
    >
      <div
        className="animate-pecat-flash audit-stamp px-4 py-2 text-[20px]"
        style={{
          backgroundColor: 'var(--kertas)',
          color: 'var(--merah)',
        }}
      >
        DIPECAT
      </div>
    </div>
  ) : null;

  // Dead spectator view
  if (!human.isAlive) {
    return (
      <footer
        style={footerStyle}
        className="relative z-20 shrink-0 px-2 py-1.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 text-[14px] min-w-0">
          <Skull
            className="w-4 h-4 shrink-0"
            style={{ color: isLight ? 'var(--merah)' : 'var(--teks-bahaya)' }}
          />
          <span className="truncate font-semibold">
            Kamu sudah keluar (Mode Penonton).
          </span>
        </div>
        {state.phase === 'NIGHT' && !isMultiplayer && (
          <GameButton
            variant="aksi-malam"
            size="sedang"
            theme="dark"
            loading={isSubmitting}
            onClick={() => triggerNightSubmit()}
          >
            <FastForward className="w-4 h-4 shrink-0" />
            <span>LANJUT</span>
          </GameButton>
        )}
        {state.phase === 'MORNING' && canControlPhase && (
          <GameButton
            variant="utama"
            size="sedang"
            theme="light"
            onClick={() => {
              soundEngine.playClick();
              onProceedToDay();
            }}
          >
            <span>MULAI DISKUSI</span>
          </GameButton>
        )}
        {state.phase === 'VOTE' && !isMultiplayer && (
          <GameButton
            variant="utama"
            size="sedang"
            theme="light"
            onClick={() => triggerVoteSubmit(true)}
          >
            <span>LIHAT HASIL</span>
          </GameButton>
        )}
      </footer>
    );
  }

  // NIGHT phase — EVERY role uses identical aksi-malam button (color, size, position, animation, sound)
  if (state.phase === 'NIGHT') {
    if (isMultiplayer && hasSubmittedPhaseAction) {
      return (
        <footer
          style={footerStyle}
          className="relative z-20 shrink-0 px-2 py-1.5 flex items-center justify-between gap-2"
        >
          <div
            className="flex items-center gap-2 text-[14px] font-mono-ledger font-semibold min-w-0"
            style={{ color: 'var(--kuning)' }}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Menunggu pemain lain{' '}
              {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
            </span>
          </div>
          {isRoomHost && (
            <GameButton
              variant="garis"
              size="sedang"
              theme="dark"
              onClick={() => {
                soundEngine.playClick();
                onForceResolveNight();
              }}
            >
              Lanjut Paksa
            </GameButton>
          )}
        </footer>
      );
    }

    // Bos Koruptor
    if (role.choosesFraudScheme) {
      if (!isPro) {
        return (
          <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5">
            <GameButton
              variant="aksi-malam"
              size="besar"
              theme="dark"
              fullWidth
              loading={isSubmitting}
              onClick={() => triggerNightSubmit()}
            >
              <Moon className="w-4 h-4 shrink-0" />
              <span className="truncate">BOBOL KAS (-Rp 250 Jt)</span>
            </GameButton>
          </footer>
        );
      }

      const chosenScheme = FRAUD_SCHEME_LIST.find((s) => s.id === selectedFraudSchemeId);
      return (
        <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5 space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto ledger-scroll">
            {FRAUD_SCHEME_LIST.map((scheme) => {
              const active = selectedFraudSchemeId === scheme.id;
              return (
                <GameButton
                  key={scheme.id}
                  variant="garis"
                  size="sedang"
                  theme="dark"
                  active={active}
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectFraudScheme(scheme.id);
                  }}
                  className="shrink-0"
                >
                  <span>{scheme.name}</span>
                  <span className="font-mono-ledger text-[12px]">-Rp {scheme.cashLoss} Jt</span>
                </GameButton>
              );
            })}
          </div>
          <GameButton
            variant="aksi-malam"
            size="besar"
            theme="dark"
            fullWidth
            disabled={!chosenScheme}
            loading={isSubmitting}
            onClick={() => triggerNightSubmit()}
          >
            <Moon className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {chosenScheme
                ? `BOBOL KAS: ${chosenScheme.name.toUpperCase()}`
                : 'Pilih 1 modus dulu'}
            </span>
          </GameButton>
        </footer>
      );
    }

    // Roles without night target (Karyawan, HRD, Konsultan Licik) — SAME aksi-malam variant
    if (!role.needsNightTarget) {
      return (
        <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5">
          <GameButton
            variant="aksi-malam"
            size="besar"
            theme="dark"
            fullWidth
            loading={isSubmitting}
            onClick={() => triggerNightSubmit()}
          >
            <Moon className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isMultiplayer ? 'SIAP LANJUT KE PAGI' : 'LANJUT KE PAGI'}
            </span>
          </GameButton>
        </footer>
      );
    }

    // Orang Dalam: optional Surat Mutasi Palsu from Night 2 onward (1x per game), neutral night panel (no red reveal)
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
    const nightVerb = getNightActionVerb(human.roleId);

    return (
      <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5 space-y-2">
        {canOfferMutation && (
          <div
            className="rounded-[3px] px-3 py-2 space-y-2"
            style={{
              backgroundColor: 'var(--panel-malam)',
              border: '2px solid var(--garis-malam)',
            }}
          >
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none min-h-[28px]">
              <span className="inline-flex items-center gap-2 text-[14px] font-bold">
                <FileWarning className="w-4 h-4 shrink-0" style={{ color: 'var(--kuning)' }} />
                <span>Surat Mutasi Palsu (1x • Tebak Jabatan)</span>
              </span>
              <input
                type="checkbox"
                checked={useMutation}
                onChange={(e) => {
                  soundEngine.playClick();
                  setUseMutation(e.target.checked);
                  if (!e.target.checked) setMutationGuessRole('');
                }}
                className="w-5 h-5 cursor-pointer"
                style={{ accentColor: 'var(--kuning)' }}
              />
            </label>
            {useMutation && (
              <div className="flex items-center gap-2 overflow-x-auto ledger-scroll">
                {NON_BLACK_ROLE_IDS.map((rid) => {
                  const rDef = ROLES[rid];
                  const isDead = deadRoles.has(rid);
                  const active = mutationGuessRole === rid;
                  return (
                    <GameButton
                      key={rid}
                      variant="garis"
                      size="sedang"
                      theme="dark"
                      disabled={isDead}
                      active={active}
                      onClick={() => {
                        soundEngine.playClick();
                        setMutationGuessRole(rid);
                      }}
                      className={`shrink-0 ${isDead ? 'line-through' : ''}`}
                    >
                      {rDef.shortName}
                    </GameButton>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <GameButton
          variant="aksi-malam"
          size="besar"
          theme="dark"
          fullWidth
          disabled={!selectedTarget || !mutationReady}
          loading={isSubmitting}
          onClick={() =>
            triggerNightSubmit(
              canOfferMutation && useMutation && mutationGuessRole
                ? (mutationGuessRole as RoleId)
                : undefined
            )
          }
        >
          <Moon className="w-4 h-4 shrink-0" />
          {selectedTarget ? (
            canOfferMutation && useMutation ? (
              mutationGuessRole ? (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <span className="shrink-0 font-mono-ledger">MUTASI #{selectedTarget.seat}</span>
                  <span className="truncate">
                    — {ROLES[mutationGuessRole as RoleId].shortName.toUpperCase()}
                  </span>
                </span>
              ) : (
                <span>Pilih jabatan dulu</span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 min-w-0">
                <span className="shrink-0 font-mono-ledger">
                  {nightVerb} #{selectedTarget.seat}
                </span>
                <span className="truncate">{cleanTargetName}</span>
              </span>
            )
          ) : (
            <span>Pilih 1 orang dulu</span>
          )}
        </GameButton>
      </footer>
    );
  }

  // MORNING phase
  if (state.phase === 'MORNING') {
    if (!canControlPhase) {
      return (
        <footer
          style={footerStyle}
          className="relative z-20 shrink-0 p-3 text-center text-[14px] font-mono-ledger font-semibold"
        >
          Menunggu Host memulai diskusi...
        </footer>
      );
    }
    return (
      <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5">
        <GameButton
          variant="utama"
          size="besar"
          theme="light"
          fullWidth
          onClick={() => {
            soundEngine.playClick();
            onProceedToDay();
          }}
        >
          <span>MULAI DISKUSI</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </GameButton>
      </footer>
    );
  }

  // DAY phase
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

    const hasContextRow = Boolean(selectedTarget || canHrdSkorsing);

    return (
      <footer style={footerStyle} className="relative z-20 shrink-0 px-2 py-1.5 space-y-1.5">
        {hasContextRow && (
          <div className="flex items-center gap-1.5 overflow-x-auto ledger-scroll">
            {selectedTarget && (
              <GameButton
                variant="garis"
                size="sedang"
                theme={theme}
                onClick={quickFillTarget}
                className="shrink-0 font-mono-ledger !min-h-[34px] !py-1 !px-2 !mb-0 !shadow-none text-[12px]"
              >
                Mention #{selectedTarget.seat}
              </GameButton>
            )}

            {canHrdSkorsing && (
              <GameButton
                variant="garis"
                size="sedang"
                theme={theme}
                disabled={!selectedTarget}
                onClick={() => {
                  soundEngine.playClick();
                  onUseHrdSkorsing();
                }}
                title="Sekali per game: target tidak bisa ikut voting hari ini"
                className="shrink-0 !min-h-[34px] !py-1 !px-2 !mb-0 !shadow-none text-[12px]"
              >
                <Ban className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {selectedTarget ? `Skors #${selectedTarget.seat}` : 'Pilih 1 orang dulu'}
                </span>
              </GameButton>
            )}
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-1.5">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ketik pesan (#3 sus)..."
            className="flex-1 min-w-0 min-h-[42px] px-2.5 py-1.5 rounded-[3px] text-[14px] ui-focus"
            style={{
              backgroundColor: 'var(--kertas)',
              border: '2px solid var(--tinta)',
              color: 'var(--tinta)',
            }}
          />
          <GameButton
            variant="ikon"
            theme={theme}
            type="submit"
            aria-label="Kirim"
            className="!min-h-[42px] !min-w-[42px]"
          >
            <Send className="w-4 h-4" />
          </GameButton>
          {isSuspended ? (
            <span
              className="shrink-0 min-h-[42px] px-2 rounded-[3px] font-mono-ledger text-[11px] font-bold flex items-center gap-1"
              style={{
                backgroundColor: 'var(--kertas-aktif)',
                border: '2px solid var(--tinta)',
                color: 'var(--tinta)',
              }}
            >
              <Ban className="w-3.5 h-3.5 shrink-0" />
              <span>Diskors</span>
            </span>
          ) : (
            <GameButton
              variant="garis"
              size="sedang"
              theme={theme}
              active={isReady}
              aria-pressed={isReady}
              onClick={() => {
                soundEngine.playClick();
                onToggleReadyVote();
              }}
              className="shrink-0 !min-h-[42px] !px-2 !py-1 !mb-0 !shadow-none text-[12px]"
            >
              {isReady ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Vote className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {eligibleHumans.length <= 1
                  ? 'Siap Vote'
                  : isReady
                  ? `Siap (${readyIds.length}/${needed})`
                  : `Siap Vote (${readyIds.length}/${needed})`}
              </span>
            </GameButton>
          )}
        </form>
      </footer>
    );
  }

  // VOTE phase
  if (isSuspended) {
    return (
      <footer
        style={footerStyle}
        className="relative z-20 shrink-0 px-2 py-1.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 text-[14px] font-semibold min-w-0">
          <Ban className="w-4 h-4 shrink-0" style={{ color: 'var(--merah)' }} />
          <span className="truncate">
            Kamu sedang diskors hari ini dan tidak bisa ikut voting.
          </span>
        </div>
        {!isMultiplayer ? (
          <GameButton
            variant="utama"
            size="sedang"
            theme="light"
            loading={isSubmitting}
            onClick={() => triggerVoteSubmit(true)}
            className="shrink-0"
          >
            Lanjutkan Voting
          </GameButton>
        ) : isRoomHost ? (
          <GameButton
            variant="garis"
            size="sedang"
            theme="light"
            onClick={() => {
              soundEngine.playClick();
              onForceResolveVote();
            }}
            className="shrink-0"
          >
            Selesaikan
          </GameButton>
        ) : null}
      </footer>
    );
  }

  if (isMultiplayer && hasSubmittedPhaseAction) {
    return (
      <>
        {stampOverlay}
        <footer
          style={footerStyle}
          className="relative z-20 shrink-0 px-2 py-1.5 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-[14px] font-mono-ledger font-bold min-w-0">
            <Clock className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Suara masuk {phaseProgress ? `(${phaseProgress.submitted}/${phaseProgress.total})` : '...'}
            </span>
          </div>
          {isRoomHost && (
            <GameButton
              variant="garis"
              size="sedang"
              theme="light"
              onClick={() => {
                soundEngine.playClick();
                onForceResolveVote();
              }}
              className="shrink-0"
            >
              Selesaikan
            </GameButton>
          )}
        </footer>
      </>
    );
  }

  return (
    <>
      {stampOverlay}
      <footer
        style={footerStyle}
        className="relative z-20 shrink-0 px-2 py-1.5 flex items-center gap-2"
      >
        <GameButton
          variant="garis"
          size="besar"
          theme="light"
          loading={isSubmitting}
          onClick={() => triggerVoteSubmit(true)}
          className="shrink-0"
        >
          LEWATI
        </GameButton>
        <GameButton
          variant="stempel"
          size="besar"
          theme="light"
          fullWidth
          disabled={!selectedTarget}
          loading={isSubmitting}
          onClick={() => triggerVoteSubmit(false)}
          className="min-w-0 flex-1"
        >
          <Gavel className="w-4 h-4 shrink-0" />
          {selectedTarget ? (
            <span className="inline-flex items-center gap-1 min-w-0">
              <span className="shrink-0 font-mono-ledger">
                PECAT #{selectedTarget.seat}
              </span>
              <span className="truncate">{cleanTargetName}</span>
            </span>
          ) : (
            <span>Pilih 1 orang dulu</span>
          )}
        </GameButton>
      </footer>
    </>
  );
};
