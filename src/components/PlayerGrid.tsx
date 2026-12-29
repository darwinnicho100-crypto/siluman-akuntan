import React from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId, SuspectTag } from '../types/game';
import { soundEngine } from '../utils/sound';
import { isMentioningPlayer } from '../utils/mentions';
import { RoleEmblem } from './BrandIcons';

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

function getTagDisplay(tag: SuspectTag, isLight: boolean) {
  switch (tag) {
    case 'safe':
      return {
        label: '✓',
        title: 'Tandai: Aman (tap untuk ganti)',
        cls: isLight
          ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
          : 'bg-emerald-950/90 text-emerald-300 border-emerald-500/80',
      };
    case 'sus':
      return {
        label: '?',
        title: 'Tandai: Curiga (tap untuk ganti)',
        cls: isLight
          ? 'bg-amber-100 text-amber-900 border-amber-400'
          : 'bg-amber-950/90 text-amber-300 border-amber-500/80',
      };
    case 'evil':
      return {
        label: '!',
        title: 'Tandai: Koruptor (tap untuk ganti)',
        cls: isLight
          ? 'bg-red-100 text-red-800 border-red-400'
          : 'bg-red-950/90 text-red-300 border-red-500/80',
      };
    default:
      return {
        label: '·',
        title: 'Catatan pribadi (tap untuk tandai)',
        cls: isLight
          ? 'bg-slate-100 text-slate-400 border-slate-300 hover:border-slate-400'
          : 'bg-slate-800/80 text-slate-500 border-slate-700 hover:border-slate-500',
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

  const canSelectPlayer = (p: Player): boolean => {
    if (!p.isAlive || lockedAction || !me?.isAlive) return false;
    if (phase === 'MORNING' || phase === 'GAME_OVER') return false;
    const isMe = p.id === localPlayerId;
    if (phase === 'NIGHT') {
      if (!myRole.needsNightTarget) return false;
      if (humanRoleId !== 'kasir_utama' && isMe) return false;
      // H6: Orang Dalam cannot mark any Koruptor teammate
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

  // Clear 0.5s phase affordance banner (Hodent GDC 2016)
  let hintText: string | null = null;
  if (me?.isAlive && !lockedAction) {
    if (phase === 'NIGHT') {
      hintText = myRole.nightPrompt;
    } else if (phase === 'VOTE') {
      hintText = 'Tap 1 pemain untuk dipecat, lalu tekan PECAT.';
    } else if (phase === 'DAY') {
      hintText = 'Tap pemain untuk mention #nomor • Tap ikon kanan atas untuk catatan pribadi.';
    }
  }

  const renderCard = (p: Player, idx: number, colIdx: number, rowLen: number, isTopRow: boolean) => {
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
    const tagInfo = getTagDisplay(tag, isLight);
    const showTagButton = p.isAlive && !isMe && phase !== 'GAME_OVER';

    const cardSurface = !p.isAlive
      ? isLight
        ? 'bg-slate-200/80 border-slate-300 opacity-75 cursor-default'
        : 'bg-slate-950/75 border-slate-800/70 opacity-60 cursor-default'
      : isSelected
      ? isLight
        ? 'bg-amber-50 border-amber-500 animate-target-glow -translate-y-0.5 cursor-pointer shadow-md'
        : 'bg-amber-950/45 border-amber-400 animate-target-glow -translate-y-0.5 cursor-pointer'
      : selectable
      ? isLight
        ? 'bg-white border-slate-300/90 hover:border-amber-500 hover:bg-amber-50/40 hover:-translate-y-0.5 cursor-pointer shadow-xs'
        : 'bg-[#131a26] border-slate-700/80 hover:border-amber-500/70 hover:bg-slate-800/80 hover:-translate-y-0.5 cursor-pointer'
      : isLight
      ? 'bg-white/85 border-slate-200 cursor-default'
      : 'bg-slate-900/65 border-slate-800/70 cursor-default';

    return (
      <div
        key={p.id}
        role="button"
        tabIndex={selectable ? 0 : -1}
        aria-disabled={!selectable}
        style={{ animationDelay: `${idx * 30}ms` }}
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
        className={`animate-card-in relative rounded-lg border p-1.5 sm:p-2 flex flex-col items-center text-center transition-all duration-200 select-none ${bubble && p.isAlive ? 'z-30' : ''} ${cardSurface}`}
      >
        {/* Live Auto-Fading Speech Bubble (top-row renders below card so it never covers hint banner; edge-aware so #1/#5 never clip) */}
        {bubble && p.isAlive && (
          <div
            key={bubble.id}
            className={`animate-speech-pop pointer-events-none absolute z-30 w-max max-w-[145px] sm:max-w-[175px] ${
              isTopRow ? 'top-full mt-1.5' : '-top-2 -translate-y-full'
            } ${
              colIdx === 0
                ? 'left-0'
                : colIdx === rowLen - 1
                ? 'right-0'
                : 'left-1/2 -translate-x-1/2'
            }`}
          >
            {isTopRow && (
              <div className={`w-2 h-2 border-l border-t rotate-45 -mb-1 relative z-10 ${
                colIdx === 0 ? 'ml-4' : colIdx === rowLen - 1 ? 'ml-auto mr-4' : 'mx-auto'
              } ${
                me && p.id !== localPlayerId && isMentioningPlayer(bubble.text, me.seat, me.name, allPlayerNames)
                  ? 'bg-pink-100 border-pink-400'
                  : 'bg-white border-slate-300'
              }`} />
            )}
            <div className={`px-2 py-1 rounded-lg shadow-lg text-[10px] leading-tight font-medium text-left break-words ${
                me && p.id !== localPlayerId && isMentioningPlayer(bubble.text, me.seat, me.name, allPlayerNames)
                  ? 'bg-pink-100 text-slate-900 border border-pink-400 ring-2 ring-pink-300/80'
                  : 'bg-white text-slate-900 border border-slate-300'
              }`}>
              {bubble.text.length > 44 ? `${bubble.text.slice(0, 42)}…` : bubble.text}
            </div>
            {!isTopRow && (
              <div className={`w-2 h-2 border-r border-b rotate-45 -mt-1 ${
                colIdx === 0 ? 'ml-4' : colIdx === rowLen - 1 ? 'ml-auto mr-4' : 'mx-auto'
              } ${
                me && p.id !== localPlayerId && isMentioningPlayer(bubble.text, me.seat, me.name, allPlayerNames)
                  ? 'bg-pink-100 border-pink-400'
                  : 'bg-white border-slate-300'
              }`} />
            )}
          </div>
        )}

        {/* Top row: BIG seat number + right badges (Vote count / Selected / Suspect Tag) */}
        <div className="w-full flex items-center justify-between gap-1 mb-0.5">
          <span
            className={`px-1.5 py-0.2 rounded font-mono-ledger text-[11px] font-black leading-tight ${
              isLight
                ? 'bg-slate-900 text-white'
                : 'bg-slate-800 text-amber-300 border border-slate-700'
            }`}
          >
            #{p.seat}
          </span>

          <div className="flex items-center gap-1">
            {p.votesReceived > 0 && (
              <span className="px-1.5 rounded bg-red-600 text-white font-mono-ledger text-[10px] font-black shadow-xs">
                {p.votesReceived}
              </span>
            )}
            {isSelected && p.isAlive && (
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            )}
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
                className={`w-4.5 h-4.5 rounded border text-[10px] font-mono-ledger font-black flex items-center justify-center cursor-pointer transition ${tagInfo.cls}`}
              >
                {tagInfo.label}
              </button>
            )}
          </div>
        </div>

        {/* Avatar */}
        <div className="relative mb-0.5">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-mono-ledger font-bold text-xs text-white border border-black/15 shadow-inner"
            style={{ backgroundColor: p.isAlive ? p.avatarColor : '#475569' }}
          >
            {showRole && p.roleId !== 'hidden' ? (
              <RoleEmblem roleId={p.roleId} className="w-5.5 h-5.5 sm:w-6 sm:h-6" />
            ) : (
              <span>{p.initials}</span>
            )}
          </div>
          {!showRole && p.isAlive && (
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'
              }`}
            >
              <Lock className={`w-2 h-2 ${isLight ? 'text-slate-500' : 'text-slate-400'}`} />
            </span>
          )}
        </div>

        {/* Name */}
        <div
          className={`font-heading text-[11px] font-bold leading-tight truncate w-full ${
            isLight ? 'text-slate-900' : 'text-slate-100'
          }`}
        >
          {p.name.replace(' (Bot)', '')}
          {isMe && <span className="text-amber-500 ml-0.5">★</span>}
        </div>

        {/* M1: Marked Tumbal / Tax Guess indicator */}
        {isSuspended && (
          <span className="mt-0.5 px-1.5 py-0.2 rounded bg-amber-600 text-white font-mono-ledger text-[9px] font-bold tracking-wide">
            SKORS
          </span>
        )}
        {isMyProtected && (
          <span className="mt-0.5 px-1.5 py-0.2 rounded bg-emerald-600 text-white font-mono-ledger text-[9px] font-bold tracking-wide">
            LINDUNG
          </span>
        )}
        {isMyTumbal && (
          <span className="mt-0.5 px-1.5 py-0.2 rounded bg-red-600/90 text-white font-mono-ledger text-[9px] font-bold tracking-wide">
            TUMBAL
          </span>
        )}
        {isMyTaxGuess && (
          <span className="mt-0.5 px-1.5 py-0.2 rounded bg-violet-600/90 text-white font-mono-ledger text-[9px] font-bold tracking-wide">
            TEBAKAN
          </span>
        )}

        {/* Role tag when visible */}
        {showRole && pRole && (
          <div
            className={`mt-0.5 text-[9px] font-mono-ledger font-bold truncate w-full ${
              pRole.faction === 'HITAM'
                ? isLight
                  ? 'text-red-700'
                  : 'text-red-400'
                : pRole.faction === 'NETRAL'
                ? isLight
                  ? 'text-violet-700'
                  : 'text-violet-300'
                : isLight
                ? 'text-emerald-700'
                : 'text-emerald-400'
            }`}
          >
            {pRole.shortName}
          </div>
        )}

        {/* Fired stamp + Wolvesville bottom-right revealed role badge */}
        {!p.isAlive && (
          <>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="animate-stamp-slam audit-stamp text-[9px] sm:text-[10px] text-red-600 bg-white/95 px-1.5 py-0.5 rounded-xs shadow-md">
                DIPECAT
              </span>
            </div>
            <div
              className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-slate-900 border border-white/80 flex items-center justify-center shadow"
              title={`Peran asli: ${pRole?.name ?? 'Tersembunyi'}`}
            >
              {p.roleId !== 'hidden' && <RoleEmblem roleId={p.roleId} className="w-3.5 h-3.5" />}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="Daftar Pemain"
      className={`relative z-10 shrink-0 px-2 sm:px-4 pt-2 pb-2 border-b space-y-1.5 transition-colors ${
        isLight
          ? 'bg-slate-100/75 border-slate-200/90'
          : 'bg-[#0c1017]/55 border-slate-800/80'
      }`}
    >
      {hintText && (
        <div
          className={`text-[10px] sm:text-[11px] font-heading font-semibold text-center whitespace-normal break-words leading-snug px-2 py-0.5 rounded ${
            isLight
              ? 'bg-white/80 text-slate-700 border border-slate-200'
              : 'bg-indigo-950/50 text-indigo-200 border border-indigo-800/50'
          }`}
        >
          {hintText}
        </div>
      )}

      <div className={`relative z-20 grid gap-1.5 sm:gap-2 ${topCount === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {topRow.map((p, i) => renderCard(p, i, i, topRow.length, true))}
      </div>

      <div
        className={`relative z-10 grid gap-1.5 sm:gap-2 ${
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
