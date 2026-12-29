import React, { useState } from 'react';
import { Check, ClipboardCopy, RotateCcw, Trophy } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GameState } from '../types/game';
import { buildMatchLogText } from '../utils/logExport';
import { soundEngine } from '../utils/sound';
import { GameButton } from './GameButton';
import { RoleAvatar } from './RoleAvatar';

interface GameOverModalProps {
  state: GameState;
  isMultiplayer: boolean;
  isHost: boolean;
  onPlayAgain: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  isMultiplayer,
  isHost,
  onPlayAgain,
}) => {
  const [copied, setCopied] = useState(false);

  if (state.phase !== 'GAME_OVER' || !state.winner) return null;

  const humanWon = state.winner.winnerPlayerIds.includes(state.humanPlayerId);

  const handleCopyLog = async () => {
    const text = buildMatchLogText(state);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      soundEngine.playClick();
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'var(--scrim)' }}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] rounded-[3px] flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--panel-malam)',
          border: '2px solid var(--garis-malam)',
          color: 'var(--teks-malam)',
        }}
      >
        <div
          className="px-4 py-4 space-y-2"
          style={{
            borderBottom: '2px solid var(--garis-malam)',
            borderTop:
              state.winner.faction === 'HITAM'
                ? '4px solid var(--merah)'
                : state.winner.faction === 'PUTIH'
                ? '4px solid var(--hijau)'
                : '4px solid var(--kuning)',
          }}
        >
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 shrink-0" style={{ color: 'var(--kuning)' }} />
            <span
              className="text-[12px] font-mono-ledger font-bold uppercase"
              style={{ color: 'var(--kuning)' }}
            >
              {humanWon ? 'KAMU MENANG' : 'GAME SELESAI'}
            </span>
          </div>
          <h2 className="text-[20px] font-bold leading-snug">{state.winner.title}</h2>
          <p className="text-[14px] leading-snug">{state.winner.reason}</p>

          <div className="flex flex-wrap gap-2 pt-1 text-[12px] font-mono-ledger font-bold">
            <span
              className="px-2 py-1 rounded-[3px]"
              style={{
                backgroundColor: 'var(--kuning)',
                color: 'var(--tinta)',
              }}
            >
              Sisa Kas: Rp {state.cash.toLocaleString('id-ID')} Jt
            </span>
            {state.ruleMode === 'pro' ? (
              <span
                className="px-2 py-1 rounded-[3px]"
                style={{ border: '1px solid var(--garis-malam)' }}
              >
                Opini Akhir: {state.opinion}
              </span>
            ) : (
              <span
                className="px-2 py-1 rounded-[3px]"
                style={{ border: '1px solid var(--garis-malam)' }}
              >
                Salah Pecat: {state.wrongFires}/{state.maxWrongFires}
              </span>
            )}
            <span
              className="px-2 py-1 rounded-[3px]"
              style={{ border: '1px solid var(--garis-malam)' }}
            >
              Hari ke-{state.day}
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto ledger-scroll">
          <div
            className="px-4 py-2 text-[12px] font-mono-ledger font-bold uppercase"
            style={{
              borderBottom: '1px solid var(--garis-malam)',
              color: 'var(--teks-malam-redup)',
            }}
          >
            Peran Semua Pemain
          </div>
          {state.players.map((p) => {
            const role = p.roleId === 'hidden' ? null : ROLES[p.roleId];
            const isMe = p.id === state.humanPlayerId;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 px-4 py-2 text-[14px]"
                style={{
                  borderBottom: '1px solid var(--garis-malam)',
                  borderLeft: isMe ? '4px solid var(--kuning)' : '4px solid transparent',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {role && (
                    <RoleAvatar
                      roleId={role.id}
                      variant="icon"
                      className="w-7 h-7 rounded-[2px] shrink-0 border border-[var(--garis-malam)]"
                    />
                  )}
                  <span
                    className="font-mono-ledger text-[12px] font-bold shrink-0"
                    style={{ color: 'var(--kuning)' }}
                  >
                    #{p.seat}
                  </span>
                  <span className="font-bold truncate">
                    {p.name.replace(' (Bot)', '')}
                    {isMe ? ' (Kamu)' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="text-[12px] font-mono-ledger font-bold"
                    style={{
                      color:
                        role?.faction === 'HITAM' ? 'var(--teks-bahaya)' : 'var(--teks-malam)',
                    }}
                  >
                    {role?.name ?? 'Tersembunyi'}
                  </span>
                  <span
                    className="text-[12px] font-mono-ledger font-bold px-2 py-0.5 rounded-[3px]"
                    style={{
                      backgroundColor: p.isAlive ? 'var(--hijau)' : 'var(--merah)',
                      color: 'var(--putih)',
                    }}
                  >
                    {p.isAlive ? 'AKTIF' : `DIPECAT H${p.firedOnDay}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="p-3 grid sm:grid-cols-2 gap-2"
          style={{ borderTop: '2px solid var(--garis-malam)' }}
        >
          <GameButton
            variant="garis"
            size="besar"
            theme="dark"
            fullWidth
            onClick={handleCopyLog}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>CATATAN DISALIN</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="w-4 h-4 shrink-0" />
                <span>SALIN CATATAN</span>
              </>
            )}
          </GameButton>

          {!isMultiplayer || isHost ? (
            <GameButton
              variant="utama"
              size="besar"
              theme="dark"
              fullWidth
              onClick={() => {
                soundEngine.playClick();
                onPlayAgain();
              }}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{isMultiplayer ? 'MAIN LAGI DI ROOM INI' : 'MAIN LAGI'}</span>
            </GameButton>
          ) : (
            <div
              className="min-h-[48px] px-3 rounded-[3px] font-mono-ledger text-[12px] font-bold flex items-center justify-center"
              style={{
                border: '1px solid var(--garis-malam)',
                color: 'var(--teks-malam-redup)',
              }}
            >
              Menunggu Host mulai ulang...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
