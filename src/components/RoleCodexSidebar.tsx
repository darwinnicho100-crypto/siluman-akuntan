import React from 'react';
import { BookMarked, X } from 'lucide-react';
import { getActiveRoleIds, ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { FactionEmblem } from './BrandIcons';
import { RoleAvatar } from './RoleAvatar';
import { GameButton } from './GameButton';

interface RoleCodexSidebarProps {
  humanRoleId: RoleId | null;
  deadRoleIds: RoleId[];
  isLight: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const RoleCodexSidebar: React.FC<RoleCodexSidebarProps> = ({
  humanRoleId,
  deadRoleIds,
  isLight,
  mobileOpen,
  onCloseMobile,
}) => {
  const activeRoles = getActiveRoleIds().map((id) => ROLES[id]);
  const theme = isLight ? 'light' : 'dark';

  const content = (
    <div
      className="h-full flex flex-col"
      style={{
        backgroundColor: isLight ? 'var(--kertas)' : 'var(--panel-malam)',
        borderRight: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
        color: isLight ? 'var(--tinta)' : 'var(--teks-malam)',
      }}
    >
      <div
        className="px-3 py-2 flex items-center justify-between gap-2 shrink-0"
        style={{
          borderBottom: isLight ? '2px solid var(--tinta)' : '2px solid var(--garis-malam)',
        }}
      >
        <div className="flex items-center gap-2">
          <BookMarked className="w-4 h-4 shrink-0" />
          <span className="text-[14px] font-bold uppercase tracking-wide">
            Daftar 10 Peran
          </span>
        </div>
        <GameButton
          variant="ikon"
          theme={theme}
          onClick={onCloseMobile}
          className="lg:hidden"
          aria-label="Tutup Daftar Peran"
        >
          <X className="w-4 h-4" />
        </GameButton>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto ledger-scroll">
        {activeRoles.map((role) => {
          const isMine = role.id === humanRoleId;
          const isDead = deadRoleIds.includes(role.id);
          return (
            <div
              key={role.id}
              className="px-3 py-2 flex items-start gap-2"
              style={{
                borderBottom: isLight
                  ? '1px solid var(--garis-kertas)'
                  : '1px solid var(--garis-malam)',
                borderLeft: isMine ? '4px solid var(--kuning)' : '4px solid transparent',
                backgroundColor: isMine
                  ? isLight
                    ? 'var(--kertas-aktif)'
                    : 'var(--malam-aktif)'
                  : 'transparent',
                opacity: isDead ? 0.55 : 1,
              }}
            >
              <RoleAvatar roleId={role.id} variant="icon" className="w-9 h-9 rounded-[3px] shrink-0 mt-0.5 border border-[var(--tinta)]" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`font-bold text-[14px] truncate ${isDead ? 'line-through' : ''}`}>
                    {role.name}
                  </span>
                  {isMine && (
                    <span
                      className="text-[12px] font-mono-ledger font-bold px-1 rounded-[3px] shrink-0"
                      style={{
                        backgroundColor: 'var(--kuning)',
                        color: 'var(--tinta)',
                      }}
                    >
                      KAMU
                    </span>
                  )}
                </div>
                <div
                  className="text-[12px] font-mono-ledger font-semibold truncate"
                  style={{
                    color: isLight ? 'var(--hijau)' : 'var(--kuning)',
                  }}
                >
                  {role.abilityName}
                </div>
                <p
                  className="text-[12px] leading-snug mt-0.5"
                  style={{
                    color: isLight ? 'var(--tinta-redup)' : 'var(--teks-malam-redup)',
                  }}
                >
                  {role.summary}
                </p>
              </div>
              <FactionEmblem faction={role.faction} className="w-4 h-4 shrink-0 mt-1" />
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
          <div className="w-76 max-w-[85vw] h-full">{content}</div>
          <div
            className="flex-1"
            style={{ backgroundColor: 'var(--scrim)' }}
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
};
