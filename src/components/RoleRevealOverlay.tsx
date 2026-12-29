import React from 'react';
import { ArrowRight, Users } from 'lucide-react';
import { ROLES } from '../data/roles';
import { Player, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { RoleAvatar } from './RoleAvatar';
import { GameButton } from './GameButton';

interface RoleRevealOverlayProps {
  roleId: RoleId;
  partners?: Player[];
  onStart: () => void;
}

export const RoleRevealOverlay: React.FC<RoleRevealOverlayProps> = ({
  roleId,
  partners = [],
  onStart,
}) => {
  const role = ROLES[roleId];

  const meta =
    role.faction === 'HITAM'
      ? {
          teamTitle: 'TIM KORUPTOR',
          goal: 'Kuras kas kantor atau buat pegawai jujur 3x salah pecat.',
          accent: 'var(--teks-bahaya)',
        }
      : role.faction === 'NETRAL'
      ? {
          teamTitle: 'MAIN SENDIRI',
          goal: 'Menang sendirian dengan syarat khusus peranmu.',
          accent: 'var(--kuning)',
        }
      : {
          teamTitle: 'PEGAWAI JUJUR',
          goal: 'Temukan dan pecat semua koruptor sebelum kas habis.',
          accent: 'var(--kuning)',
        };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-3 select-none overflow-hidden"
      style={{
        backgroundColor: 'var(--panel-malam)',
        color: 'var(--teks-malam)',
      }}
    >
      <div
        className="w-full max-w-sm rounded-[3px] p-4 flex flex-col items-center text-center space-y-3"
        style={{
          backgroundColor: 'var(--panel-malam)',
          border: '2px solid var(--garis-malam)',
        }}
      >
        <span
          className="px-3 py-0.5 rounded-[3px] text-[12px] font-mono-ledger font-bold tracking-widest uppercase"
          style={{
            border: '2px solid var(--garis-malam)',
            color: meta.accent,
          }}
        >
          {meta.teamTitle}
        </span>

        <div
          className="w-24 h-32 rounded-[3px] overflow-hidden shrink-0"
          style={{
            border: '2px solid var(--kuning)',
          }}
        >
          <RoleAvatar
            roleId={role.id}
            variant="portrait"
            alt={role.name}
            className="w-full h-full"
          />
        </div>

        <div className="space-y-0.5">
          <h2 className="text-[24px] font-bold leading-tight">{role.name}</h2>
          <div
            className="text-[12px] font-mono-ledger font-bold uppercase tracking-wider"
            style={{ color: 'var(--kuning)' }}
          >
            Skill: {role.abilityName}
          </div>
          <p className="text-[13px] leading-snug pt-0.5">{role.summary}</p>
        </div>

        <div
          className="w-full px-3 py-2 rounded-[3px] text-[13px] text-left"
          style={{
            border: '1px solid var(--garis-malam)',
            borderLeft: '4px solid var(--kuning)',
          }}
        >
          <strong>Tujuan:</strong> {meta.goal}
        </div>

        {partners.length > 0 && (
          <div
            className="w-full px-3 py-2 rounded-[3px] text-[13px] flex items-center gap-2 text-left"
            style={{
              backgroundColor: 'var(--malam-bahaya)',
              border: '1px solid var(--merah)',
              color: 'var(--teks-bahaya)',
            }}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>
              Rekan Koruptor:{' '}
              <strong>
                {partners
                  .map((p) => `#${p.seat} ${p.name.replace(' (Bot)', '')}`)
                  .join(', ')}
              </strong>
            </span>
          </div>
        )}

        <GameButton
          variant="utama"
          size="besar"
          theme="dark"
          fullWidth
          onClick={() => {
            soundEngine.playClick();
            onStart();
          }}
        >
          <span>MULAI MAIN</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </GameButton>
      </div>
    </div>
  );
};
