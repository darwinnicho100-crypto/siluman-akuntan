import React from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { RoleEmblem } from './BrandIcons';

interface PlayerGridProps {
  players: Player[];
  localPlayerId: string;
  humanRoleId: RoleId;
  phase: GamePhase;
  selectedTargetId: string | null;
  lockedAction?: boolean;
  onSelectTarget: (playerId: string) => void;
}

export const PlayerGrid: React.FC<PlayerGridProps> = ({
  players,
  localPlayerId,
  humanRoleId,
  phase,
  selectedTargetId,
  lockedAction = false,
  onSelectTarget,
}) => {
  const humanFaction = ROLES[humanRoleId].faction;
  const topCount = players.length <= 7 ? 4 : Math.ceil(players.length / 2);
  const topRow = players.slice(0, topCount);
  const bottomRow = players.slice(topCount);

  const canSelectPlayer = (p: Player): boolean => {
    if (!p.isAlive || lockedAction) return false;
    if (phase === 'MORNING' || phase === 'GAME_OVER') return false;
    const isMe = p.id === localPlayerId;
    if (phase === 'NIGHT') {
      const myRole = ROLES[humanRoleId];
      if (!myRole.needsNightTarget) return false;
      if (humanRoleId !== 'kasir_utama' && isMe) return false;
      return true;
    }
    if (phase === 'DAY' || phase === 'VOTE') {
      return !isMe;
    }
    return false;
  };

  const renderCard = (p: Player, idx: number) => {
    const isMe = p.id === localPlayerId;
    const selectable = canSelectPlayer(p);
    const isSelected = selectedTargetId === p.id;
    const pRole = ROLES[p.roleId];
    const showRole =
      isMe ||
      !p.isAlive ||
      phase === 'GAME_OVER' ||
      (humanFaction === 'HITAM' && pRole.faction === 'HITAM');

    return (
      <button
        key={p.id}
        type="button"
        disabled={!selectable}
        style={{ animationDelay: `${idx * 35}ms` }}
        onClick={() => {
          if (!selectable) return;
          soundEngine.playClick();
          onSelectTarget(p.id);
        }}
        className={`animate-card-in relative rounded-lg border p-2 flex flex-col items-center text-center transition-all duration-200 select-none backdrop-blur-xs ${
          !p.isAlive
            ? 'bg-slate-950/75 border-slate-800/70 opacity-60 cursor-default'
            : isSelected
            ? 'bg-amber-950/45 border-amber-400 animate-target-glow -translate-y-0.5 cursor-pointer'
            : selectable
            ? 'bg-slate-900/75 border-slate-700/70 hover:border-amber-500/60 hover:bg-slate-800/80 hover:-translate-y-0.5 cursor-pointer'
            : 'bg-slate-900/65 border-slate-800/70 cursor-default'
        }`}
      >
        {/* Top corner seat + vote/selected badge */}
        <div className="w-full flex items-center justify-between text-[10px] font-mono-ledger mb-1">
          <span className="text-slate-500">#{p.seat}</span>
          {p.votesReceived > 0 && (
            <span className="px-1.5 rounded bg-red-900/90 text-red-100 border border-red-500/70 font-bold">
              {p.votesReceived}
            </span>
          )}
          {isSelected && p.isAlive && (
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
          )}
        </div>

        {/* Avatar or Role Emblem */}
        <div className="relative mb-1">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center font-mono-ledger font-bold text-xs text-white border border-white/15 shadow-inner"
            style={{ backgroundColor: p.isAlive ? p.avatarColor : '#1e293b' }}
          >
            {showRole ? (
              <RoleEmblem roleId={p.roleId} className="w-6 h-6" />
            ) : (
              <span>{p.initials}</span>
            )}
          </div>
          {!showRole && p.isAlive && (
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
              <Lock className="w-2.5 h-2.5 text-slate-400" />
            </span>
          )}
        </div>

        {/* Name */}
        <div className="font-heading text-[11px] sm:text-xs font-bold text-slate-100 leading-tight truncate w-full">
          {p.name.replace(' (Bot)', '')}
          {isMe && <span className="text-amber-400 ml-1">★</span>}
        </div>

        {/* Compact Role tag when visible */}
        {showRole && (
          <div
            className={`mt-0.5 text-[9px] font-mono-ledger font-semibold truncate w-full ${
              pRole.faction === 'HITAM'
                ? 'text-red-400'
                : pRole.faction === 'NETRAL'
                ? 'text-violet-300'
                : 'text-emerald-400'
            }`}
          >
            {pRole.shortName}
          </div>
        )}

        {/* Animated DIPECAT Stamp */}
        {!p.isAlive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="animate-stamp-slam audit-stamp text-[10px] sm:text-xs text-red-400 bg-[#0a0d12]/90 px-2 py-0.5 rounded-xs shadow-lg">
              DIPECAT
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <section
      aria-label="Daftar Pemain"
      className="relative z-10 shrink-0 px-2.5 sm:px-4 pt-2.5 pb-2 border-b border-slate-800/80 bg-[#0c1017]/55 backdrop-blur-xs space-y-2"
    >
      <div className={`grid gap-2 ${topCount === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {topRow.map((p, i) => renderCard(p, i))}
      </div>

      <div
        className={`grid gap-2 ${
          bottomRow.length === 3
            ? 'grid-cols-3 max-w-[78%] mx-auto'
            : bottomRow.length === 4
            ? 'grid-cols-4'
            : 'grid-cols-5'
        }`}
      >
        {bottomRow.map((p, i) => renderCard(p, topCount + i))}
      </div>
    </section>
  );
};
