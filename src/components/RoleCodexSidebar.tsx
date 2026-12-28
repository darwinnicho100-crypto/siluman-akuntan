import React from 'react';
import { X } from 'lucide-react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { FactionEmblem, RoleEmblem, SilumanLogo } from './BrandIcons';

interface RoleCodexSidebarProps {
  expansionEnabled: boolean;
  playerCount: number;
  humanRoleId: RoleId | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const RoleCodexSidebar: React.FC<RoleCodexSidebarProps> = ({
  expansionEnabled,
  playerCount,
  humanRoleId,
  mobileOpen,
  onCloseMobile,
}) => {
  const activeRoleIds = getActiveRoleIds(expansionEnabled, playerCount);

  const content = (
    <div className="h-full flex flex-col bg-[#0c1017]/95 backdrop-blur-md border-r border-slate-800/80">
      <div className="px-3.5 py-3 border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <SilumanLogo className="w-7 h-7" />
          <span className="font-display text-xs font-extrabold tracking-widest text-amber-300">
            CODEX PERAN
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-white cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ledger-scroll p-2.5 space-y-1.5">
        {activeRoleIds.map((roleId) => {
          const role = ROLES[roleId];
          const isMine = humanRoleId === roleId;
          return (
            <div
              key={role.id}
              className={`px-2.5 py-2 rounded-lg border flex items-center gap-2.5 transition ${
                isMine
                  ? 'bg-amber-950/35 border-amber-500/80 shadow-md'
                  : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <RoleEmblem roleId={role.id} className="w-7 h-7 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-heading font-bold text-xs text-slate-100 truncate">
                    {role.name}
                  </span>
                  {isMine && (
                    <span className="text-[9px] font-mono-ledger font-bold px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 shrink-0">
                      KAMU
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono-ledger text-amber-400/90 truncate">
                  {role.abilityName}
                </div>
              </div>
              <FactionEmblem faction={role.faction} className="w-4 h-4 shrink-0" />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <aside className="relative z-10 hidden lg:block w-68 xl:w-72 shrink-0 h-full">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">{content}</div>
          <div className="flex-1 bg-black/65 backdrop-blur-xs" onClick={onCloseMobile} aria-hidden="true" />
        </div>
      )}
    </>
  );
};
