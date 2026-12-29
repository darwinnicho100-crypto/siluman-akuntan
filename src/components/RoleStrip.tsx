import React, { useState } from 'react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { RoleEmblem } from './BrandIcons';
import { GameButton } from './GameButton';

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
  const theme = isLight ? 'light' : 'dark';

  return (
    <div
      className="relative z-10 lg:hidden shrink-0 px-2 py-1"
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
            <GameButton
              key={roleId}
              variant="garis"
              size="sedang"
              theme={theme}
              active={isSelected}
              onClick={() => setInspectedRoleId((prev) => (prev === roleId ? null : roleId))}
              title={`${role.name}: ${role.summary}`}
              className={`shrink-0 !mb-0 !shadow-none !px-2 text-[12px] ${
                isDead ? 'opacity-50 line-through' : ''
              }`}
              style={
                isMine && !isSelected
                  ? {
                      borderColor: 'var(--kuning)',
                      borderWidth: '2px',
                    }
                  : !isSelected
                  ? {
                      borderColor: isLight ? 'var(--garis-kertas)' : 'var(--garis-malam)',
                    }
                  : undefined
              }
            >
              <RoleEmblem roleId={roleId} className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{role.shortName}</span>
            </GameButton>
          );
        })}
      </div>

      {inspected && (
        <GameButton
          variant="garis"
          size="sedang"
          theme={theme}
          fullWidth
          onClick={() => setInspectedRoleId(null)}
          className="mt-1 !mb-0 !shadow-none !justify-start text-left !whitespace-normal"
        >
          <RoleEmblem roleId={inspected.id} className="w-4 h-4 shrink-0" />
          <span className="min-w-0 flex-1 text-[12px] leading-snug">
            <strong>{inspected.name}</strong> ({inspected.abilityName}): {inspected.summary}
          </span>
        </GameButton>
      )}
    </div>
  );
};
