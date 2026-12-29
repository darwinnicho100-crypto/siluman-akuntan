import React from 'react';
import { X } from 'lucide-react';
import { getActiveRoleIds, getRoleSummary, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { FactionEmblem, RoleEmblem, SilumanLogo } from './BrandIcons';

interface RoleCodexSidebarProps {
  expansionEnabled: boolean;
  playerCount: number;
  humanRoleId: RoleId | null;
  deadRoleIds?: RoleId[];
  isLight?: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const RoleCodexSidebar: React.FC<RoleCodexSidebarProps> = ({
  expansionEnabled,
  playerCount,
  humanRoleId,
  deadRoleIds = [],
  isLight = false,
  mobileOpen,
  onCloseMobile,
}) => {
  const activeRoleIds = getActiveRoleIds(expansionEnabled, playerCount);
  const hasFramerInMatch = activeRoleIds.includes('pemalsu_ttd');

  const content = (
    <div
      className={`h-full flex flex-col backdrop-blur-md border-r transition-colors ${
        isLight
          ? 'bg-white/95 border-slate-200 text-slate-900'
          : 'bg-[#0c1017]/95 border-slate-800/80 text-slate-100'
      }`}
    >
      <div
        className={`px-3.5 py-3 border-b flex items-center justify-between shrink-0 ${
          isLight ? 'border-slate-200' : 'border-slate-800/80'
        }`}
      >
        <div className="flex items-center gap-2">
          <SilumanLogo className="w-7 h-7" />
          <span
            className={`font-display text-xs font-extrabold tracking-widest ${
              isLight ? 'text-slate-900' : 'text-amber-300'
            }`}
          >
            DAFTAR PERAN
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className={`lg:hidden p-1 rounded cursor-pointer ${
            isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
          }`}
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ledger-scroll p-2.5 space-y-1.5">
        {activeRoleIds.map((roleId) => {
          const role = ROLES[roleId];
          const isMine = humanRoleId === roleId;
          const isDead = deadRoleIds.includes(roleId);
          return (
            <div
              key={role.id}
              className={`px-2.5 py-2 rounded-lg border flex items-start gap-2.5 transition ${
                isDead
                  ? isLight
                    ? 'bg-slate-100 border-slate-200 opacity-40 grayscale'
                    : 'bg-slate-950/50 border-slate-800/60 opacity-40 grayscale'
                  : isMine
                  ? isLight
                    ? 'bg-amber-50 border-amber-400 shadow-xs'
                    : 'bg-amber-950/35 border-amber-500/80 shadow-md'
                  : isLight
                  ? 'bg-slate-50 border-slate-200'
                  : 'bg-slate-900/60 border-slate-800/80'
              }`}
            >
              <RoleEmblem roleId={role.id} className="w-7 h-7 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-heading font-bold text-xs truncate ${
                      isDead
                        ? 'line-through text-slate-400'
                        : isLight
                        ? 'text-slate-900'
                        : 'text-slate-100'
                    }`}
                  >
                    {role.name}
                  </span>
                  {isMine && (
                    <span className="text-[9px] font-mono-ledger font-bold px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 shrink-0">
                      KAMU
                    </span>
                  )}
                </div>
                <div
                  className={`text-[10px] font-mono-ledger font-bold truncate ${
                    isLight ? 'text-amber-700' : 'text-amber-400/90'
                  }`}
                >
                  {role.abilityName}
                </div>
                <p
                  className={`text-[10px] leading-snug mt-0.5 ${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  }`}
                >
                  {getRoleSummary(role.id, hasFramerInMatch)}
                </p>
              </div>
              <FactionEmblem faction={role.faction} className="w-4 h-4 shrink-0 mt-0.5" />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <aside className="relative z-20 hidden lg:block w-72 xl:w-76 shrink-0 h-full">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-76 max-w-[85vw] h-full shadow-2xl">{content}</div>
          <div className="flex-1 bg-black/55 backdrop-blur-xs" onClick={onCloseMobile} aria-hidden="true" />
        </div>
      )}
    </>
  );
};
