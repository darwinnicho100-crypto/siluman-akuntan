import React from 'react';
import { Ban, Check, Lock } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId, SuspectTag } from '../types/game';
import { soundEngine } from '../utils/sound';
import { isMentioningPlayer } from '../utils/mentions';
import { RoleEmblem } from './BrandIcons';
import { GameButton } from './GameButton';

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
        title: 'Tandai: Aman (tap untuk ganti)',
        bg: 'var(--hijau)',
        fg: 'var(--putih)',
      };
    case 'sus':
      return {
        label: '?',
        title: 'Tandai: Curiga (tap untuk ganti)',
        bg: 'var(--kuning)',
        fg: 'var(--tinta)',
      };
    case 'evil':
      return {
        label: '!',
        title: 'Tandai: Koruptor (tap untuk ganti)',
        bg: 'var(--merah)',
        fg: 'var(--putih)',
      };
    default:
      return {
        label: '·',
        title: 'Catatan pribadi (tap untuk tandai)',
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
  const humanFaction = myRole.faction;
  const me = players.find((p) => p.id === localPlayerId);
  const allPlayerNames = players.map((p) => p.name);
  const topCount = players.length <= 7 ? 4 : Math.ceil(players.length / 2);
  const topRow = players.slice(0, topCount);
  const bottomRow = players.slice(topCount);
  const theme = isLight ? 'light' : 'dark';

  const canSelectPlayer = (p: Player): boolean => {
    if (!p.isAlive || lockedAction || !me?.isAlive) return false;
    if (phase === 'MORNING' || phase === 'GAME_OVER') return false;
    const isMe = p.id === localPlayerId;
    if (phase === 'NIGHT') {
      if (!myRole.needsNightTarget) return false;
      if (humanRoleId !== 'kasir_utama' && isMe) return false;
      if (humanRoleId === 'orang_dalam' && p.roleId !== 'hidden' && ROLES[p.roleId].faction === 'HITAM') {
        return false;
      }
      return true;
    }
    if (phase === 'DAY' || phase === 'VOTE') {
      return !isMe;
    }
    return false;
  };

  let hintText: string | null = null;
  if (me?.isAlive && !lockedAction) {
    if (phase === 'NIGHT') {
      hintText = myRole.nightPrompt;
    } else if (phase === 'VOTE') {
      hintText = 'Pilih 1 kartu pegawai untuk dipecat, lalu tekan PECAT.';
    } else if (phase === 'DAY') {
      hintText = 'Tap kartu untuk mention #nomor • Tap kotak kanan atas untuk catatan.';
    }
  }

  const renderCard = (
    p: Player,
    _idx: number,
    colIdx: number,
    rowLen: number,
    isTopRow: boolean
  ) => {
    const isMe = p.id === localPlayerId;
    const selectable = canSelectPlayer(p);
    const isSelected = selectedTargetId === p.id;
    const pRole = p.roleId !== 'hidden' ? ROLES[p.roleId] : null;
    const showRole = Boolean(
      pRole &&
        (isMe ||
          !p.isAlive ||
          phase === 'GAME_OVER' ||
          (humanFaction === 'HITAM' && pRole.faction === 'HITAM'))
    );
    const isMyTumbal =
      humanRoleId === 'orang_dalam' && orangDalamTargetId === p.id && p.isAlive;
    const isMyTaxGuess =
      humanRoleId === 'petugas_pajak_independen' && independentTaxGuessId === p.id && p.isAlive;
    const isMyProtected =
      humanRoleId === 'kepala_gudang' && gudangProtectedId === p.id && p.isAlive;
    const isSuspended = suspendedPlayerId === p.id && p.isAlive;

    const bubble = activeBubbles[p.id];
    const tag = suspectTags[p.id] ?? 'none';
    const tagInfo = getTagDisplay(tag);
    const showTagButton = p.isAlive && !isMe && phase !== 'GAME_OVER';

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
      : isSuspended
      ? 'var(--merah)'
      : isLight
      ? 'var(--tinta)'
      : 'var(--garis-malam)';

    const cardBorderStyle = !p.isAlive || isSuspended ? 'dashed' : 'solid';

    const mentionedMeInBubble =
      bubble &&
      me &&
      p.id !== localPlayerId &&
      isMentioningPlayer(bubble.text, me.seat, me.name, allPlayerNames);

    return (
      <div
        key={p.id}
        role="button"
        tabIndex={selectable ? 0 : -1}
        aria-disabled={!selectable}
        aria-pressed={isSelected}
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
          borderStyle: cardBorderStyle,
          borderWidth: '2px',
          boxShadow: isSelected ? `inset 0 2px 0 ${cardBorderColor}` : 'none',
          color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
          opacity: p.isAlive ? 1 : 0.72,
        }}
        className={`relative rounded-[3px] p-1 flex flex-col items-center text-center select-none ${
          selectable ? 'cursor-pointer' : 'cursor-default'
        } ${isLight ? 'ui-focus' : 'ui-focus-dark'} ${bubble && p.isAlive ? 'z-30' : ''}`}
      >
        {/* Speech Bubble */}
        {bubble && p.isAlive && (
          <div
            key={bubble.id}
            className={`animate-speech-pop pointer-events-none absolute z-30 w-max max-w-[160px] sm:max-w-[184px] ${
              isTopRow ? 'top-full mt-1' : '-top-2 -translate-y-full'
            } ${
              colIdx === 0
                ? 'left-0'
                : colIdx === rowLen - 1
                ? 'right-0'
                : 'left-1/2 -translate-x-1/2'
            }`}
          >
            <div
              className="px-2 py-1 rounded-[3px] text-[12px] leading-snug font-semibold text-left break-words"
              style={{
                backgroundColor: mentionedMeInBubble ? 'var(--sebut)' : 'var(--kertas)',
                color: 'var(--tinta)',
                border: `2px solid ${mentionedMeInBubble ? 'var(--sebut-garis)' : 'var(--tinta)'}`,
              }}
            >
              {mentionedMeInBubble ? '@ ' : ''}
              {bubble.text.length > 44 ? `${bubble.text.slice(0, 42)}…` : bubble.text}
            </div>
          </div>
        )}

        {/* Top row: Big seat number + Tag/Vote/Selected mark */}
        <div className="w-full flex items-center justify-between gap-1">
          <span
            className="font-mono-ledger text-[14px] font-bold leading-none"
            style={{
              color: isSelected
                ? isLight
                  ? 'var(--hijau)'
                  : 'var(--kuning)'
                : isLight
                ? 'var(--tinta)'
                : 'var(--kuning)',
            }}
          >
            #{p.seat}
          </span>

          <div className="flex items-center shrink-0">
            {showTagButton && (
              <GameButton
                variant="ikon"
                size="mark"
                theme={theme}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  onCycleSuspectTag(p.id);
                }}
                title={tagInfo.title}
                aria-label={tagInfo.title}
                style={
                  tag !== 'none'
                    ? {
                        backgroundColor: tagInfo.bg,
                        color: tagInfo.fg,
                        borderColor: 'var(--tinta)',
                      }
                    : undefined
                }
              >
                <span className="font-mono-ledger text-[12px] font-bold leading-none">
                  {tagInfo.label}
                </span>
              </GameButton>
            )}
          </div>
        </div>

        {/* Employee ID Initials Box (single color, square 3px radius) */}
        <div className="relative my-1">
          <div
            className="w-8 h-8 rounded-[3px] flex items-center justify-center font-mono-ledger font-bold text-[12px]"
            style={{
              backgroundColor: p.isAlive ? 'var(--hijau)' : 'var(--garis-malam)',
              color: 'var(--putih)',
              border: '2px solid var(--tinta)',
            }}
          >
            {showRole && p.roleId !== 'hidden' ? (
              <RoleEmblem roleId={p.roleId} className="w-5 h-5" />
            ) : (
              <span>{p.initials}</span>
            )}
          </div>
          {isSelected && p.isAlive ? (
            <span
              className="absolute -bottom-1 -right-1 w-4 h-4 rounded-[3px] flex items-center justify-center"
              style={{
                backgroundColor: isLight ? 'var(--hijau)' : 'var(--kuning)',
                color: isLight ? 'var(--putih)' : 'var(--tinta)',
                border: '1px solid var(--tinta)',
              }}
              aria-label="Terpilih"
            >
              <Check className="w-3 h-3" />
            </span>
          ) : !showRole && p.isAlive ? (
            <span
              className="absolute -bottom-1 -right-1 w-4 h-4 rounded-[3px] flex items-center justify-center"
              style={{
                backgroundColor: isLight ? 'var(--kertas)' : 'var(--panel-malam)',
                border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
              }}
            >
              <Lock className="w-2.5 h-2.5" />
            </span>
          ) : null}
          {p.votesReceived > 0 && p.isAlive && (
            <span
              className="absolute -top-1 -left-2 px-1 rounded-[3px] font-mono-ledger text-[12px] font-bold leading-none"
              style={{
                backgroundColor: 'var(--merah)',
                color: 'var(--putih)',
                border: '1px solid var(--tinta)',
              }}
              title={`${p.votesReceived} suara`}
            >
              {p.votesReceived}
            </span>
          )}
        </div>

        {/* Name */}
        <div
          className={`text-[12px] font-bold leading-tight truncate w-full ${
            !p.isAlive ? 'line-through' : ''
          }`}
        >
          {p.name.replace(' (Bot)', '')}
          {isMe ? ' •' : ''}
        </div>

        {/* Status marks (shape + label, not color alone) */}
        {isSuspended && (
          <div
            className="mt-1 px-1 rounded-[3px] font-mono-ledger text-[12px] font-bold inline-flex items-center gap-1 max-w-full"
            style={{
              backgroundColor: 'var(--kuning)',
              color: 'var(--tinta)',
              border: '1px solid var(--tinta)',
            }}
          >
            <Ban className="w-3 h-3 shrink-0" />
            <span className="truncate">SKORS</span>
          </div>
        )}
        {isMyProtected && (
          <div
            className="mt-1 px-1 rounded-[3px] font-mono-ledger text-[12px] font-bold truncate max-w-full"
            style={{ backgroundColor: 'var(--hijau)', color: 'var(--putih)' }}
          >
            LINDUNG
          </div>
        )}
        {isMyTumbal && (
          <div
            className="mt-1 px-1 rounded-[3px] font-mono-ledger text-[12px] font-bold truncate max-w-full"
            style={{ backgroundColor: 'var(--merah)', color: 'var(--putih)' }}
          >
            TUMBAL
          </div>
        )}
        {isMyTaxGuess && (
          <div
            className="mt-1 px-1 rounded-[3px] font-mono-ledger text-[12px] font-bold truncate max-w-full"
            style={{ backgroundColor: 'var(--kuning)', color: 'var(--tinta)' }}
          >
            TEBAKAN
          </div>
        )}

        {/* Known role shortName */}
        {showRole && pRole && !isSuspended && !isMyProtected && !isMyTumbal && !isMyTaxGuess && (
          <div
            className="text-[12px] font-mono-ledger font-semibold truncate w-full"
            style={{
              color:
                pRole.faction === 'HITAM'
                  ? isLight
                    ? 'var(--merah)'
                    : 'var(--teks-bahaya)'
                  : isLight
                  ? 'var(--hijau)'
                  : 'var(--kuning)',
            }}
          >
            {pRole.shortName}
          </div>
        )}

        {/* Fired stamp */}
        {!p.isAlive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span
              className="animate-stamp-slam audit-stamp text-[12px] px-1 py-0.5"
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
    );
  };

  return (
    <section
      aria-label="Daftar Pemain"
      className="relative z-10 shrink-0 px-2 sm:px-4 py-2 space-y-2"
      style={{
        backgroundColor: isLight ? 'var(--garis-kertas)' : 'var(--panel-malam)',
        borderBottom: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
      }}
    >
      {hintText && (
        <div
          className="text-[12px] font-semibold text-center leading-snug px-2 py-1 rounded-[3px]"
          style={{
            backgroundColor: isLight ? 'var(--kertas)' : 'var(--panel-malam)',
            border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
            color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
          }}
        >
          {hintText}
        </div>
      )}

      <div className={`relative grid gap-1 sm:gap-2 ${topCount === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {topRow.map((p, i) => renderCard(p, i, i, topRow.length, true))}
      </div>

      <div
        className={`relative grid gap-1 sm:gap-2 ${
          bottomRow.length === 3
            ? 'grid-cols-3 max-w-[78%] mx-auto'
            : bottomRow.length === 4
            ? 'grid-cols-4'
            : 'grid-cols-5'
        }`}
      >
        {bottomRow.map((p, i) => renderCard(p, topCount + i, i, bottomRow.length, false))}
      </div>
    </section>
  );
};
