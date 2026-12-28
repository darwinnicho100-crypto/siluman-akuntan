import React from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, Player, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';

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

  const renderCard = (p: Player) => {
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
        onClick={() => {
          if (!selectable) return;
          soundEngine.playClick();
          onSelectTarget(p.id);
        }}
        className={`relative rounded-md border p-2 flex flex-col items-center text-center transition select-none ${
          !p.isAlive
            ? 'bg-[#11141a] border-[#232936] opacity-65 cursor-default'
            : isSelected
            ? 'bg-amber-950/35 border-amber-500 ring-1 ring-amber-500/70 cursor-pointer'
            : selectable
            ? 'bg-[#151b24] border-[#263042] hover:border-slate-500 hover:bg-[#1a222e] cursor-pointer'
            : 'bg-[#151b24] border-[#222b3a] cursor-default'
        }`}
      >
        <div className="w-full flex items-center justify-between text-[10px] font-mono-ledger mb-1">
          <span className="text-slate-500">#{p.seat}</span>
          {p.votesReceived > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-red-900/80 text-red-200 border border-red-700 font-bold">
              {p.votesReceived}v
            </span>
          )}
          {isSelected && p.isAlive && (
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
          )}
        </div>

        <div
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-mono-ledger font-bold text-xs sm:text-sm text-white border border-white/15 mb-1 shrink-0"
          style={{ backgroundColor: p.isAlive ? p.avatarColor : '#334155' }}
        >
          {p.initials}
        </div>

        <div className="text-[11px] sm:text-xs font-semibold text-slate-100 leading-tight truncate w-full">
          {p.name}
          {isMe && <span className="text-amber-400 ml-1">(Kamu)</span>}
        </div>

        {showRole ? (
          <div
            className={`mt-0.5 text-[9px] sm:text-[10px] font-mono-ledger truncate w-full ${
              pRole.faction === 'HITAM'
                ? 'text-red-400'
                : pRole.faction === 'NETRAL'
                ? 'text-violet-300'
                : 'text-emerald-400'
            }`}
          >
            {pRole.shortName}
          </div>
        ) : (
          <div className="mt-0.5 text-[9px] font-mono-ledger text-slate-500 flex items-center gap-0.5">
            <ShieldAlert className="w-2.5 h-2.5" />
            <span>Jabatan Rahasia</span>
          </div>
        )}

        {!p.isAlive && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="audit-stamp text-[10px] sm:text-xs text-red-400 bg-[#0e1116]/85 px-2 py-0.5 -rotate-12 rounded-sm shadow">
              DI-PHK
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <section
      aria-label="Grid Pegawai"
      className="shrink-0 px-2.5 sm:px-4 pt-2.5 pb-2 border-b border-[#242e3f] bg-[#10141b] space-y-2"
    >
      <div className={`grid gap-2 ${topCount === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}>
        {topRow.map(renderCard)}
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
        {bottomRow.map(renderCard)}
      </div>
    </section>
  );
};
