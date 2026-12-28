import React from 'react';
import { Shield, X } from 'lucide-react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import { RoleId } from '../types/game';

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
    <div className="h-full flex flex-col bg-[#11151c] border-r border-[#242e3f]">
      <div className="px-3.5 py-3 border-b border-[#242e3f] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-500" />
          <div>
            <h2 className="text-xs font-bold tracking-wider uppercase text-slate-100">
              Role &amp; Ability Codex
            </h2>
            <p className="text-[10px] font-mono-ledger text-slate-400">
              {activeRoleIds.length} Jabatan Aktif
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          aria-label="Tutup Codex"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ledger-scroll p-2.5 space-y-2">
        {activeRoleIds.map((roleId) => {
          const role = ROLES[roleId];
          const isMine = humanRoleId === roleId;
          return (
            <div
              key={role.id}
              className={`p-2.5 rounded border transition ${
                isMine
                  ? 'bg-amber-950/30 border-amber-500/80 shadow-sm'
                  : 'bg-[#151a22] border-[#222b3a]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="font-bold text-xs text-slate-100 leading-tight">
                  {role.name}
                </span>
                <span
                  className={`text-[9px] font-mono-ledger font-bold px-1.5 py-0.5 rounded shrink-0 ${
                    role.faction === 'PUTIH'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                      : role.faction === 'HITAM'
                      ? 'bg-red-950 text-red-300 border border-red-800/60'
                      : 'bg-violet-950 text-violet-300 border border-violet-800/60'
                  }`}
                >
                  {role.faction === 'PUTIH'
                    ? 'PUTIH'
                    : role.faction === 'HITAM'
                    ? 'HITAM'
                    : 'SOLO'}
                </span>
              </div>

              {isMine && (
                <div className="inline-block mb-1 text-[9px] font-mono-ledger font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                  PERAN KAMU
                </div>
              )}

              <div className="text-[11px] font-mono-ledger text-amber-400/90 mb-0.5">
                {role.abilityName}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{role.summary}</p>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / Tablet permanent left sidebar */}
      <aside className="hidden lg:block w-72 xl:w-80 shrink-0 h-full">{content}</aside>

      {/* Mobile slide-out drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-72 max-w-[82vw] h-full shadow-2xl">{content}</div>
          <div
            className="flex-1 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
};
