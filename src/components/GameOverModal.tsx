import React, { useState } from 'react';
import { Check, ClipboardCopy, RotateCcw, Trophy } from 'lucide-react';
import { ROLES } from '../data/roles';
import { GameState } from '../types/game';
import { buildMatchLogText } from '../utils/logExport';
import { soundEngine } from '../utils/sound';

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
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-xl max-h-[90dvh] bg-[#141922] border border-[#2c384d] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div
          className={`px-5 py-4 border-b border-[#263042] ${
            state.winner.faction === 'PUTIH'
              ? 'bg-emerald-950/50'
              : state.winner.faction === 'HITAM'
              ? 'bg-red-950/50'
              : 'bg-violet-950/50'
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span className="text-xs font-mono-ledger font-bold text-amber-300">
              {humanWon ? 'KAMU MENANG!' : 'GAME SELESAI'}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-100">
            {state.winner.title}
          </h2>
          <p className="text-xs text-slate-300 mt-1">{state.winner.reason}</p>

          <div className="flex flex-wrap gap-2 mt-3 text-[11px] font-mono-ledger">
            <span className="px-2 py-0.5 rounded bg-[#0e1116]/80 border border-[#2a3446] text-amber-300">
              Sisa Kas: Rp {state.cash.toLocaleString('id-ID')} Jt
            </span>
            {state.ruleMode === 'pro' ? (
              <span className="px-2 py-0.5 rounded bg-[#0e1116]/80 border border-[#2a3446] text-slate-200">
                Opini Akhir: {state.opinion}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-[#0e1116]/80 border border-[#2a3446] text-slate-200">
                Salah Pecat: {state.wrongFires}/{state.maxWrongFires}
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-[#0e1116]/80 border border-[#2a3446] text-slate-300">
              Hari ke-{state.day}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto ledger-scroll p-4 space-y-2">
          <div className="text-[11px] font-mono-ledger text-slate-400 uppercase mb-1">
            Peran Semua Pemain
          </div>
          {state.players.map((p) => {
            const role = p.roleId === 'hidden' ? null : ROLES[p.roleId];
            const isMe = p.id === state.humanPlayerId;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#10141b] border border-[#222b3a] text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-ledger text-slate-500">#{p.seat}</span>
                  <span className="font-semibold text-slate-100 truncate">
                    {p.name.replace(' (Bot)', '')}
                    {isMe && <span className="text-amber-400 ml-1">(Kamu)</span>}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono-ledger text-[11px] font-bold ${
                      role?.faction === 'PUTIH'
                        ? 'text-emerald-400'
                        : role?.faction === 'HITAM'
                        ? 'text-red-400'
                        : 'text-violet-300'
                    }`}
                  >
                    {role?.name ?? 'Tersembunyi'}
                  </span>
                  <span
                    className={`text-[10px] font-mono-ledger px-1.5 py-0.5 rounded ${
                      p.isAlive
                        ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/70'
                        : 'bg-red-950/70 text-red-300 border border-red-800/70'
                    }`}
                  >
                    {p.isAlive ? 'AKTIF' : `DIPECAT H${p.firedOnDay}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3.5 border-t border-[#242e3f] bg-[#11151c] grid sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyLog}
            className="py-2.5 px-3 rounded bg-[#1b2433] hover:bg-[#253145] border border-[#334155] text-slate-100 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>CATATAN DISALIN!</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="w-4 h-4 text-amber-400" />
                <span>SALIN CATATAN GAME</span>
              </>
            )}
          </button>

          {!isMultiplayer || isHost ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onPlayAgain();
              }}
              className="py-2.5 px-3 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isMultiplayer ? 'MAIN LAGI DI ROOM INI' : 'MAIN LAGI'}</span>
            </button>
          ) : (
            <div className="py-2.5 px-3 rounded bg-[#161c26] border border-[#263042] text-slate-400 font-mono-ledger text-[11px] flex items-center justify-center">
              Menunggu Host mulai ulang...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
