import React, { useState } from 'react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { RoleAvatar } from './RoleAvatar';

interface RoleStripProps {
  humanRoleId: RoleId;
  deadRoleIds: RoleId[];
  isLight: boolean;
}

export const RoleStrip: React.FC<RoleStripProps> = ({
  humanRoleId,
  deadRoleIds,
  isLight,
}) => {
  const [inspectedRoleId, setInspectedRoleId] = useState<RoleId | null>(null);
  const activeRoleIds = getActiveRoleIds();
  const inspected = inspectedRoleId ? ROLES[inspectedRoleId] : null;

  return (
    <div
      className="relative z-10 lg:hidden shrink-0 px-1.5 py-0.5"
      style={{
        backgroundColor: isLight ? 'var(--kertas)' : 'var(--panel-malam)',
        borderBottom: isLight ? '1px solid var(--garis-kertas)' : '1px solid var(--garis-malam)',
      }}
    >
      <div className="flex items-center gap-1 overflow-x-auto ledger-scroll">
        {activeRoleIds.map((roleId) => {
          const role = ROLES[roleId];
          const isDead = deadRoleIds.includes(roleId);
          const isMine = roleId === humanRoleId;
          const isSelected = inspectedRoleId === roleId;

          return (
            <button
              key={roleId}
              type="button"
              onClick={() => setInspectedRoleId((prev) => (prev === roleId ? null : roleId))}
              title={`${role.name}: ${role.summary}`}
              className={`shrink-0 h-6 px-1.5 rounded-[3px] inline-flex items-center gap-1 text-[11px] font-bold leading-none cursor-pointer ${
                isDead ? 'opacity-50 line-through' : ''
              }`}
              style={{
                backgroundColor: isSelected
                  ? isLight
                    ? 'var(--kertas-aktif)'
                    : 'var(--malam-aktif)'
                  : 'transparent',
                color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
                border: isSelected
                  ? `1.5px solid ${isLight ? 'var(--hijau)' : 'var(--kuning)'}`
                  : isMine
                  ? '1.5px solid var(--kuning)'
                  : isLight
                  ? '1px solid var(--garis-kertas)'
                  : '1px solid var(--garis-malam)',
              }}
            >
              <RoleAvatar roleId={roleId} variant="icon" className="w-4 h-4 rounded-[2px] shrink-0" />
              <span className="whitespace-nowrap">{role.shortName}</span>
            </button>
          );
        })}
      </div>

      {inspected && (
        <button
          type="button"
          onClick={() => setInspectedRoleId(null)}
          className="mt-1 w-full px-2 py-1 rounded-[3px] flex items-center gap-2 text-left cursor-pointer"
          style={{
            backgroundColor: isLight ? 'var(--kertas-aktif)' : 'var(--malam-aktif)',
            color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
            border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
          }}
        >
          <RoleAvatar roleId={inspected.id} variant="icon" className="w-6 h-6 rounded-[2px] shrink-0" />
          <span className="min-w-0 flex-1 text-[12px] leading-snug">
            <strong>{inspected.name}</strong> ({inspected.abilityName}): {inspected.summary}
          </span>
        </button>
      )}
    </div>
  );
};
