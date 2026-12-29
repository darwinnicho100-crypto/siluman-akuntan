import React from 'react';
import { ArrowRight, Users } from 'lucide-react';
import { getRoleSummary, ROLES } from '../data/roles';
import { Player, RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { RoleEmblem } from './BrandIcons';

interface RoleRevealOverlayProps {
  roleId: RoleId;
  partners?: Player[];
  hasFramerInMatch?: boolean;
  onStart: () => void;
}

export const RoleRevealOverlay: React.FC<RoleRevealOverlayProps> = ({
  roleId,
  partners = [],
  hasFramerInMatch = false,
  onStart,
}) => {
  const role = ROLES[roleId];

  const theme =
    role.faction === 'HITAM'
      ? {
          bg: 'bg-[#7f1d1d]',
          ring: 'border-red-300/40 bg-red-950/45',
          badge: 'bg-red-950/70 text-red-100 border-red-400/40',
          teamTitle: 'TIM KORUPTOR',
          goal: 'Kuras kas kantor atau buat pegawai jujur 3x salah pecat.',
          btn: 'bg-white text-red-950 hover:bg-red-50',
        }
      : role.faction === 'NETRAL'
      ? {
          bg: 'bg-[#4c1d95]',
          ring: 'border-violet-300/40 bg-violet-950/45',
          badge: 'bg-violet-950/70 text-violet-100 border-violet-300/40',
          teamTitle: 'SOLO NETRAL',
          goal: 'Menang sendirian dengan syarat khusus peranmu.',
          btn: 'bg-white text-violet-950 hover:bg-violet-50',
        }
      : {
          bg: 'bg-[#065f46]',
          ring: 'border-emerald-300/40 bg-emerald-950/45',
          badge: 'bg-emerald-950/70 text-emerald-100 border-emerald-300/40',
          teamTitle: 'PEGAWAI JUJUR',
          goal: 'Temukan dan pecat semua koruptor sebelum kas habis.',
          btn: 'bg-white text-emerald-950 hover:bg-emerald-50',
        };

  return (
    <div
      className={`fixed inset-0 z-50 ${theme.bg} text-white flex flex-col items-center justify-center p-6 select-none overflow-hidden`}
      style={{
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.08) 1.5px, transparent 1.5px)',
        backgroundSize: '24px 24px',
      }}
    >
      <div className="animate-role-reveal w-full max-w-sm flex flex-col items-center text-center space-y-5">
        <span
          className={`px-3 py-1 rounded-full border text-[11px] font-mono-ledger font-bold tracking-widest uppercase ${theme.badge}`}
        >
          {theme.teamTitle}
        </span>

        <div
          className={`w-28 h-28 rounded-full border-2 flex items-center justify-center shadow-2xl ${theme.ring}`}
        >
          <RoleEmblem roleId={role.id} className="w-16 h-16" />
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-3xl sm:text-4xl font-black tracking-wide text-white">
            {role.name}
          </h2>
          <div className="text-xs font-mono-ledger font-bold uppercase tracking-widest text-white/80">
            Skill: {role.abilityName}
          </div>
          <p className="text-sm sm:text-base font-medium text-white/95 leading-snug max-w-xs mx-auto">
            {getRoleSummary(role.id, hasFramerInMatch)}
          </p>
        </div>

        <div className="w-full px-4 py-2.5 rounded-xl bg-black/20 border border-white/15 text-xs text-white/90">
          <strong className="text-white">Tujuan:</strong> {theme.goal}
        </div>

        {partners.length > 0 && (
          <div className="w-full px-4 py-2.5 rounded-xl bg-black/30 border border-red-300/30 text-xs text-red-100 flex items-center justify-center gap-2">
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

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onStart();
          }}
          className={`w-full py-3.5 px-6 rounded-xl font-heading font-extrabold text-sm sm:text-base tracking-wide shadow-xl flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.98] ${theme.btn}`}
        >
          <span>MULAI MAIN</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
