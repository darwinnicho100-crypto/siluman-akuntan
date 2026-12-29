import React from 'react';
import { Ban, Check, MessageSquare } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId, SuspectTag } from '../types/game';
import { soundEngine } from '../utils/sound';
import { isMentioningPlayer } from '../utils/mentions';
import { getVisibleRoleForPlayer } from '../utils/roleVisibility';
import { MysteryAvatar, RoleAvatar } from './RoleAvatar';

export interface SpeechBubbleData {
  id: string;
  text: string;
}

interface PlayerGridProps {
  players: Player[];
  localPlayerId: string;
  humanRoleId: RoleId;
  phase: GamePhase;
  isLight: boolean;
  selectedTargetId: string | null;
  orangDalamTargetId?: string | null;
  independentTaxGuessId?: string | null;
  gudangProtectedId?: string | null;
  suspendedPlayerId?: string | null;
  lockedAction?: boolean;
  activeBubbles: Record<string, SpeechBubbleData>;
  suspectTags: Record<string, SuspectTag>;
  onSelectTarget: (playerId: string) => void;
  onCycleSuspectTag: (playerId: string) => void;
}

function getTagDisplay(tag: SuspectTag) {
  switch (tag) {
    case 'safe':
      return {
        label: '✓',
        title: 'Catatan: Aman (tap ganti)',
        bg: 'var(--hijau)',
        fg: 'var(--putih)',
      };
    case 'sus':
      return {
        label: '?',
        title: 'Catatan: Curiga (tap ganti)',
        bg: 'var(--kuning)',
        fg: 'var(--tinta)',
      };
    case 'evil':
      return {
        label: '!',
        title: 'Catatan: Koruptor (tap ganti)',
        bg: 'var(--merah)',
        fg: 'var(--putih)',
      };
    default:
      return {
        label: '·',
        title: 'Catatan pribadi (tap tandai)',
        bg: 'transparent',
        fg: 'inherit',
      };
  }
}

export const PlayerGrid: React.FC<PlayerGridProps> = ({
  players,
  localPlayerId,
  humanRoleId,
  phase,
  isLight,
  selectedTargetId,
  orangDalamTargetId = null,
  independentTaxGuessId = null,
  gudangProtectedId = null,
  suspendedPlayerId = null,
  lockedAction = false,
  activeBubbles,
  suspectTags,
  onSelectTarget,
  onCycleSuspectTag,
}) => {
  const myRole = ROLES[humanRoleId];
  const me = players.find((p) => p.id === localPlayerId);
  const allPlayerNames = players.map((p) => p.name);

  const canSelectPlayer = (p: Player): boolean => {
    if (!p.isAlive || lockedAction || !me?.isAlive) return false;
    if (phase === 'MORNING' || phase === 'GAME_OVER') return false;
    const isMe = p.id === localPlayerId;
    if (phase === 'NIGHT') {
      if (!myRole.needsNightTarget) return false;
      if (humanRoleId !== 'kasir_utama' && isMe) return false;
      if (
        humanRoleId === 'orang_dalam' &&
        p.roleId !== 'hidden' &&
        ROLES[p.roleId].faction === 'HITAM'
      ) {
        return false;
      }
      return true;
    }
    if (phase === 'DAY' || phase === 'VOTE') {
      return !isMe;
    }
    return false;
  };

  return (
    <section
      aria-label="Daftar Pemain"
      className="relative z-10 shrink-0 px-1.5 sm:px-3 py-1"
      style={{
        backgroundColor: isLight ? 'var(--garis-kertas)' : 'var(--panel-malam)',
        borderBottom: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
      }}
    >
      <div className="grid grid-cols-5 lg:grid-cols-10 gap-1 sm:gap-1.5">
        {players.map((p) => {
          const isMe = p.id === localPlayerId;
          const selectable = canSelectPlayer(p);
          const isSelected = selectedTargetId === p.id;
          const visibleRoleId = getVisibleRoleForPlayer({
            player: p,
            localPlayerId,
            humanRoleId,
            phase,
          });
          const visibleRole = visibleRoleId ? ROLES[visibleRoleId] : null;

          const isMyTumbal =
            humanRoleId === 'orang_dalam' && orangDalamTargetId === p.id && p.isAlive;
          const isMyTaxGuess =
            humanRoleId === 'petugas_pajak_independen' &&
            independentTaxGuessId === p.id &&
            p.isAlive;
          const isMyProtected =
            humanRoleId === 'kepala_gudang' && gudangProtectedId === p.id && p.isAlive;
          const isSuspended = suspendedPlayerId === p.id && p.isAlive;

          const bubble = activeBubbles[p.id];
          const mentionedMeInBubble = Boolean(
            bubble &&
              p.isAlive &&
              me &&
              p.id !== localPlayerId &&
              isMentioningPlayer(bubble.text, me.seat, me.name, allPlayerNames)
          );

          const tag = suspectTags[p.id] ?? 'none';
          const tagInfo = getTagDisplay(tag);
          const showTagButton = p.isAlive && !isMe && phase !== 'GAME_OVER';

          const cleanName = p.name.replace(' (Bot)', '');
          // Never include role info in aria-label or title unless visibleRole is legitimately known
          const tileLabel = visibleRole
            ? `#${p.seat} ${cleanName}${isMe ? ' (Kamu)' : ''} - ${visibleRole.name}`
            : `#${p.seat} ${cleanName}${isMe ? ' (Kamu)' : ''}`;

          const cardBg = !p.isAlive
            ? isLight
              ? 'var(--garis-kertas)'
              : 'var(--panel-malam)'
            : isSelected
            ? isLight
              ? 'var(--kertas-aktif)'
              : 'var(--malam-aktif)'
            : isLight
            ? 'var(--kertas)'
            : 'var(--panel-malam)';

          const cardBorderColor = !p.isAlive
            ? isLight
              ? 'var(--tinta-redup)'
              : 'var(--garis-malam)'
            : isSelected
            ? isLight
              ? 'var(--hijau)'
              : 'var(--kuning)'
            : mentionedMeInBubble
            ? isLight
              ? 'var(--sebut-garis)'
              : 'var(--sebut-malam-garis)'
            : isSuspended
            ? 'var(--merah)'
            : isMe
            ? 'var(--kuning)'
            : isLight
            ? 'var(--tinta)'
            : 'var(--garis-malam)';

          const statusMark = isSuspended
            ? { label: 'SKORS', bg: 'var(--kuning)', fg: 'var(--tinta)', icon: true }
            : isMyProtected
            ? { label: 'LINDUNG', bg: 'var(--hijau)', fg: 'var(--putih)', icon: false }
            : isMyTumbal
            ? { label: 'TUMBAL', bg: 'var(--merah)', fg: 'var(--putih)', icon: false }
            : isMyTaxGuess
            ? { label: 'TEBAKAN', bg: 'var(--kuning)', fg: 'var(--tinta)', icon: false }
            : null;

          return (
            <div
              key={p.id}
              role="button"
              tabIndex={selectable ? 0 : -1}
              aria-disabled={!selectable}
              aria-pressed={isSelected}
              aria-label={tileLabel}
              title={tileLabel}
              onClick={() => {
                if (!selectable) return;
                soundEngine.playClick();
                onSelectTarget(p.id);
              }}
              onKeyDown={(e) => {
                if (selectable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  soundEngine.playClick();
                  onSelectTarget(p.id);
                }
              }}
              style={{
                backgroundColor: cardBg,
                borderColor: cardBorderColor,
                borderStyle: !p.isAlive || isSuspended ? 'dashed' : 'solid',
                borderWidth: '2px',
                color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
                opacity: p.isAlive ? 1 : 0.68,
              }}
              className={`relative rounded-[3px] p-0.5 flex flex-col items-center text-center select-none min-h-[58px] ${
                selectable ? 'cursor-pointer' : 'cursor-default'
              } ${isLight ? 'ui-focus' : 'ui-focus-dark'}`}
            >
              {/* Compact square avatar box with overlaid badges */}
              <div
                className="relative w-[42px] h-[42px] sm:w-12 sm:h-12 rounded-[2px] overflow-hidden shrink-0"
                style={{
                  border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
                }}
              >
                {visibleRoleId ? (
                  <RoleAvatar
                    roleId={visibleRoleId}
                    variant="icon"
                    alt={visibleRole?.name}
                    className={`w-full h-full ${!p.isAlive ? 'grayscale' : ''}`}
                  />
                ) : (
                  <MysteryAvatar seat={p.seat} isLight={isLight} className="w-full h-full" />
                )}

                {/* Seat number top-left */}
                <span
                  className="absolute top-0 left-0 px-1 py-[1px] font-mono-ledger text-[10px] font-bold leading-none rounded-br-[2px]"
                  style={{
                    backgroundColor: isSelected
                      ? isLight
                        ? 'var(--hijau)'
                        : 'var(--kuning)'
                      : 'rgba(22, 33, 28, 0.84)',
                    color: isSelected
                      ? isLight
                        ? 'var(--putih)'
                        : 'var(--tinta)'
                      : 'var(--putih)',
                  }}
                >
                  {p.seat}
                </span>

                {/* Vote count bottom-left */}
                {p.votesReceived > 0 && p.isAlive && (
                  <span
                    className="absolute bottom-0 left-0 px-1 py-[1px] font-mono-ledger text-[10px] font-bold leading-none rounded-tr-[2px]"
                    style={{
                      backgroundColor: 'var(--merah)',
                      color: 'var(--putih)',
                    }}
                    title={`${p.votesReceived} suara`}
                  >
                    {p.votesReceived}
                  </span>
                )}

                {/* Selected checkmark or compact talking indicator bottom-right */}
                {isSelected && p.isAlive ? (
                  <span
                    className="absolute bottom-0 right-0 w-4 h-4 flex items-center justify-center rounded-tl-[2px]"
                    style={{
                      backgroundColor: isLight ? 'var(--hijau)' : 'var(--kuning)',
                      color: isLight ? 'var(--putih)' : 'var(--tinta)',
                    }}
                    aria-label="Terpilih"
                  >
                    <Check className="w-3 h-3" />
                  </span>
                ) : bubble && p.isAlive ? (
                  <span
                    className="absolute bottom-0 right-0 w-4 h-4 flex items-center justify-center rounded-tl-[2px]"
                    style={{
                      backgroundColor: mentionedMeInBubble
                        ? isLight
                          ? 'var(--sebut-garis)'
                          : 'var(--sebut-malam-garis)'
                        : isLight
                        ? 'var(--kertas)'
                        : 'var(--panel-malam)',
                      color: mentionedMeInBubble
                        ? 'var(--putih)'
                        : isLight
                        ? 'var(--tinta)'
                        : 'var(--kuning)',
                      borderTop: `1px solid ${
                        mentionedMeInBubble ? 'var(--sebut-garis)' : 'var(--tinta)'
                      }`,
                      borderLeft: `1px solid ${
                        mentionedMeInBubble ? 'var(--sebut-garis)' : 'var(--tinta)'
                      }`,
                    }}
                    aria-label="Sedang bicara"
                    title="Sedang bicara"
                  >
                    <MessageSquare className="w-2.5 h-2.5" />
                  </span>
                ) : null}

                {/* Status mark strip along bottom of avatar (zero extra height) */}
                {statusMark && (
                  <div
                    className="absolute inset-x-0 bottom-0 px-0.5 py-[1px] font-mono-ledger text-[9px] font-bold leading-none flex items-center justify-center gap-0.5"
                    style={{
                      backgroundColor: statusMark.bg,
                      color: statusMark.fg,
                    }}
                  >
                    {statusMark.icon && <Ban className="w-2.5 h-2.5 shrink-0" />}
                    <span className="truncate">{statusMark.label}</span>
                  </div>
                )}

                {/* Fired stamp */}
                {!p.isAlive && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/25">
                    <span
                      className="animate-stamp-slam audit-stamp text-[9px] px-0.5 py-0 leading-tight"
                      style={{
                        backgroundColor: 'var(--kertas)',
                        color: 'var(--merah)',
                      }}
                    >
                      DIPECAT
                    </span>
                  </div>
                )}
              </div>

              {/* Suspect note button pinned to tile top-right */}
              {showTagButton && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onCycleSuspectTag(p.id);
                  }}
                  title={tagInfo.title}
                  aria-label={tagInfo.title}
                  className="absolute -top-0.5 -right-0.5 w-5 h-5 flex items-center justify-center rounded-[2px] font-mono-ledger text-[11px] font-bold leading-none cursor-pointer z-10"
                  style={{
                    backgroundColor:
                      tag !== 'none'
                        ? tagInfo.bg
                        : isLight
                        ? 'var(--kertas)'
                        : 'var(--panel-malam)',
                    color:
                      tag !== 'none'
                        ? tagInfo.fg
                        : isLight
                        ? 'var(--tinta-redup)'
                        : 'var(--teks-malam-redup)',
                    border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
                  }}
                >
                  {tagInfo.label}
                </button>
              )}

              {/* Tiny name label */}
              <div
                className={`text-[10px] sm:text-[11px] font-bold leading-tight truncate w-full mt-0.5 px-0.5 ${
                  !p.isAlive ? 'line-through' : ''
                }`}
              >
                {cleanName}
                {isMe ? '•' : ''}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
