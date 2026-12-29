import React, { useState } from 'react';
import { getActiveRoleIds, getRoleSummary, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { RoleEmblem } from './BrandIcons';

interface RoleStripProps {
  expansionEnabled: boolean;
  playerCount: number;
  humanRoleId: RoleId;
  deadRoleIds: RoleId[];
  isLight: boolean;
}

export const RoleStrip: React.FC<RoleStripProps> = ({
  expansionEnabled,
  playerCount,
  humanRoleId,
  deadRoleIds,
  isLight,
}) => {
  const [inspectedRoleId, setInspectedRoleId] = useState<RoleId | null>(null);
  const activeRoleIds = getActiveRoleIds(expansionEnabled, playerCount);
  const hasFramerInMatch = activeRoleIds.includes('pemalsu_ttd');
  const inspected = inspectedRoleId ? ROLES[inspectedRoleId] : null;

  return (
    <div
      className={`relative z-20 shrink-0 border-b px-2 sm:px-4 py-1.5 transition-colors ${
        isLight
          ? 'bg-white/90 border-slate-200/90 text-slate-800'
          : 'bg-[#0c111b]/90 border-slate-800/80 text-slate-200'
      }`}
    >
      <div className="flex items-center gap-1.5 overflow-x-auto ledger-scroll">
        {activeRoleIds.map((roleId) => {
          const role = ROLES[roleId];
          const isDead = deadRoleIds.includes(roleId);
          const isMine = roleId === humanRoleId;
          const isSelected = inspectedRoleId === roleId;
          const factionBorder =
            role.faction === 'HITAM'
              ? isLight
                ? 'border-red-300 bg-red-50/80'
                : 'border-red-800/70 bg-red-950/35'
              : role.faction === 'NETRAL'
              ? isLight
                ? 'border-violet-300 bg-violet-50/80'
                : 'border-violet-800/70 bg-violet-950/35'
              : isLight
              ? 'border-slate-200 bg-slate-50'
              : 'border-slate-800 bg-slate-900/75';

          return (
            <button
              key={roleId}
              type="button"
              onClick={() => setInspectedRoleId((prev) => (prev === roleId ? null : roleId))}
              className={`shrink-0 px-1.5 py-0.5 rounded-md border flex items-center gap-1 transition cursor-pointer ${factionBorder} ${
                isDead ? 'opacity-30 grayscale' : ''
              } ${
                isMine
                  ? isLight
                    ? 'ring-1 ring-amber-500 border-amber-400'
                    : 'ring-1 ring-amber-400 border-amber-500'
                  : ''
              } ${isSelected ? 'ring-2 ring-sky-500' : ''}`}
              title={`${role.name}: ${getRoleSummary(role.id, hasFramerInMatch)}`}
            >
              <RoleEmblem roleId={roleId} className="w-4 h-4 shrink-0" />
              <span
                className={`text-[10px] font-heading font-bold whitespace-nowrap ${
                  isDead ? 'line-through' : ''
                } ${isLight ? 'text-slate-800' : 'text-slate-200'}`}
              >
                {role.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {inspected && (
        <button
          type="button"
          onClick={() => setInspectedRoleId(null)}
          className={`mt-1.5 w-full text-left px-2.5 py-1.5 rounded-md border text-[11px] flex items-center gap-2 cursor-pointer transition ${
            isLight
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-slate-950 text-slate-100 border-amber-500/60'
          }`}
        >
          <RoleEmblem roleId={inspected.id} className="w-4 h-4 shrink-0" />
          <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">
            <strong>{inspected.name}</strong> ({inspected.abilityName}): {getRoleSummary(inspected.id, hasFramerInMatch)}
          </span>
        </button>
      )}
    </div>
  );
};
