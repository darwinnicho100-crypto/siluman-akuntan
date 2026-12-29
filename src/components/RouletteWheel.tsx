import React, { useEffect, useRef, useState } from 'react';
import { Lock, RotateCw, ArrowRight } from 'lucide-react';
import { ROLES } from '../data/roles';
import { RoleId } from '../types/game';
import { soundEngine } from '../utils/sound';
import { GameButton } from './GameButton';

interface RouletteWheelProps {
  roleIds: RoleId[];
  lockedRoleId: RoleId | null;
  forcedRoleId?: RoleId | null; // Deterministic target role for Multiplayer
  excludedRandomRoleIds?: RoleId[];
  onRoleLocked: (roleId: RoleId) => void;
  onAcceptAndEnter: () => void;
}

const SLICE_COLORS = [
  '#1b2636',
  '#223044',
  '#1a2c38',
  '#243347',
  '#1f2a3c',
  '#351e24',
  '#3f2229',
  '#2e2038',
  '#2b273c',
  '#252c3f',
];

export const RouletteWheel: React.FC<RouletteWheelProps> = ({
  roleIds,
  lockedRoleId,
  forcedRoleId,
  excludedRandomRoleIds,
  onRoleLocked,
  onAcceptAndEnter,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef<number>(0);
  const [isSpinning, setIsSpinning] = useState(false);

  const drawWheel = (angle: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 10;
    const sliceAngle = (Math.PI * 2) / roleIds.length;

    ctx.clearRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#151a22';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    roleIds.forEach((roleId, i) => {
      const start = angle + i * sliceAngle;
      const end = start + sliceAngle;
      const role = ROLES[roleId];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();

      const isSelected = lockedRoleId === roleId && !isSpinning;
      ctx.fillStyle = isSelected
        ? role.faction === 'HITAM'
          ? '#7f1d1d'
          : role.faction === 'NETRAL'
          ? '#4c1d95'
          : '#065f46'
        : SLICE_COLORS[i % SLICE_COLORS.length];
      ctx.fill();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isSelected ? '#f59e0b' : '#2d3a4f';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = isSelected ? '#fef3c7' : '#cbd5e1';
      const label = role.shortName.toUpperCase();
      const outerAnchor = radius - 8;
      const innerSafe = 32; // center hub radius 22 + padding
      const maxWidth = outerAnchor - innerSafe;
      let fontSize = label.length > 8 ? 9.5 : 11;
      ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
      while (ctx.measureText(label).width > maxWidth && fontSize > 7) {
        fontSize -= 0.5;
        ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
      }
      ctx.fillText(label, outerAnchor, 4);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#0e1116';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = lockedRoleId ? '#f59e0b' : '#475569';
    ctx.stroke();

    ctx.fillStyle = lockedRoleId ? '#f59e0b' : '#94a3b8';
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lockedRoleId ? '1x' : 'SPIN', cx, cy);
  };

  useEffect(() => {
    drawWheel(rotationRef.current);
  }, [roleIds, lockedRoleId, isSpinning]);

  const handleSpin = () => {
    if (isSpinning || lockedRoleId) return;
    setIsSpinning(true);

    const forcedIdx = forcedRoleId ? roleIds.indexOf(forcedRoleId) : -1;
    const excluded = new Set(excludedRandomRoleIds ?? []);
    const eligibleIndices = roleIds
      .map((r, i) => (!excluded.has(r) ? i : -1))
      .filter((i) => i >= 0);
    const fallbackPool = eligibleIndices.length > 0 ? eligibleIndices : roleIds.map((_, i) => i);
    const chosenIndex =
      forcedIdx >= 0 ? forcedIdx : fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
    const sliceAngle = (Math.PI * 2) / roleIds.length;
    const targetSliceCenter = chosenIndex * sliceAngle + sliceAngle / 2;
    const desiredFinalAngle = -Math.PI / 2 - targetSliceCenter;
    const extraSpins = Math.PI * 2 * (5 + Math.floor(Math.random() * 2));
    const startAngle = rotationRef.current;
    const normalizedDesired =
      ((desiredFinalAngle - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const totalDelta = extraSpins + normalizedDesired;

    const duration = 3200;
    const startTime = performance.now();
    let lastTickSlice = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const currentAngle = startAngle + totalDelta * eased;
      rotationRef.current = currentAngle;
      drawWheel(currentAngle);

      const pointerAngle =
        ((-Math.PI / 2 - currentAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const currentSlice = Math.floor(pointerAngle / sliceAngle);
      if (currentSlice !== lastTickSlice) {
        lastTickSlice = currentSlice;
        soundEngine.playTick(560 + (1 - t) * 280);
      }

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        soundEngine.playRoleReveal();
        onRoleLocked(roleIds[chosenIndex]);
      }
    };

    requestAnimationFrame(animate);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        <div
          className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0"
          style={{
            borderLeft: '9px solid transparent',
            borderRight: '9px solid transparent',
            borderTop: '15px solid var(--kuning)',
          }}
          aria-hidden="true"
        />
        <canvas ref={canvasRef} width={240} height={240} />
      </div>

      {!lockedRoleId ? (
        <GameButton
          variant="aksi-malam"
          size="besar"
          theme="dark"
          fullWidth
          disabled={isSpinning}
          onClick={handleSpin}
          className="max-w-xs"
        >
          <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
          <span>{isSpinning ? 'MENGACAK PERAN...' : 'ACAK PERAN'}</span>
        </GameButton>
      ) : (
        <div className="w-full max-w-xs flex flex-col gap-2">
          <div
            className="flex items-center justify-center gap-2 text-[12px] font-mono-ledger font-bold rounded-[3px] py-1 px-2"
            style={{
              backgroundColor: 'var(--malam-aktif)',
              border: '1px solid var(--kuning)',
              color: 'var(--kuning)',
            }}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>PERAN TERKUNCI</span>
          </div>
          <GameButton
            variant="utama"
            size="besar"
            theme="dark"
            fullWidth
            onClick={() => {
              soundEngine.playClick();
              onAcceptAndEnter();
            }}
          >
            <span>MULAI MAIN</span>
            <ArrowRight className="w-4 h-4" />
          </GameButton>
        </div>
      )}
    </div>
  );
};
