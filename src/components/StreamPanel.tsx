import { isMentioningPlayer } from '../utils/mentions';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  Gavel,
  Lock,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { ROLES } from '../data/roles';
import { GamePhase, RoleId, RuleMode, StreamItem } from '../types/game';

interface StreamPanelProps {
  items: StreamItem[];
  localPlayerId: string;
  localPlayerSeat: number;
  localPlayerName: string;
  allPlayerNames?: string[];
  humanRoleId: RoleId;
  phase: GamePhase;
  ruleMode: RuleMode;
  isLight: boolean;
}

export const StreamPanel: React.FC<StreamPanelProps> = ({
  items,
  localPlayerId,
  localPlayerSeat,
  localPlayerName,
  allPlayerNames,
  humanRoleId,
  phase,
  ruleMode,
  isLight,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [nightTab, setNightTab] = useState<'night' | 'day'>('night');
  const isPro = ruleMode === 'pro';
  const myRole = ROLES[humanRoleId];

  // Auto-switch to Aksi Malam tab whenever NIGHT begins
  useEffect(() => {
    if (phase === 'NIGHT') {
      setNightTab('night');
    }
  }, [phase]);

  const visibleItems = items.filter(
    (item) => !item.isPrivate || !item.recipientId || item.recipientId === localPlayerId
  );

  const displayedItems =
    phase === 'NIGHT' && nightTab === 'night'
      ? visibleItems.filter(
          (item) =>
            item.kind === 'PRIVATE_REPORT' ||
            (item.kind === 'SYSTEM' && item.phase === 'NIGHT')
        )
      : visibleItems;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedItems.length, nightTab, phase]);

  return (
    <section
      aria-label="Pesan & Kejadian"
      className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {/* Wolvesville-style Night Tab Split: Aksi Malam | Chat Siang */}
      {phase === 'NIGHT' && (
        <div className="shrink-0 px-3 pt-2 pb-1 flex items-center gap-1.5 border-b border-slate-800/80 bg-[#0b0f17]/80">
          <button
            type="button"
            onClick={() => setNightTab('night')}
            className={`flex-1 py-1.5 px-2.5 rounded-md font-heading text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              nightTab === 'night'
                ? 'bg-indigo-600 text-white shadow'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Aksi Malam</span>
          </button>
          <button
            type="button"
            onClick={() => setNightTab('day')}
            className={`flex-1 py-1.5 px-2.5 rounded-md font-heading text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              nightTab === 'day'
                ? 'bg-slate-700 text-white shadow'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat Siang</span>
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto ledger-scroll px-2.5 sm:px-4 py-2 space-y-1.5">
        {phase === 'NIGHT' && nightTab === 'night' && (
          <div className="rounded-lg border border-indigo-500/50 bg-indigo-950/50 px-3 py-2 text-xs text-indigo-100 flex items-center gap-2">
            <Moon className="w-4 h-4 text-indigo-300 shrink-0" />
            <span>
              <strong>{myRole.abilityName}:</strong> {myRole.nightPrompt}
            </span>
          </div>
        )}

        {displayedItems.map((item) => {
          if (item.kind === 'MEMO' && item.memo) {
            const { memo } = item;
            return (
              <article
                key={item.id}
                className={`animate-msg-in rounded-lg border p-2.5 space-y-1.5 ${
                  isLight
                    ? 'bg-rose-50 border-rose-300 text-rose-950 shadow-xs'
                    : 'bg-[#1a140c]/90 border-amber-600/70 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-1.5 font-heading text-xs font-extrabold ${
                      isLight ? 'text-rose-700' : 'text-amber-400'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{isPro ? memo.scheme.name : `Kabar Pagi • Hari ${memo.day}`}</span>
                  </div>
                  <span
                    className={`font-mono-ledger text-[11px] font-bold px-2 py-0.5 rounded border ${
                      isLight
                        ? 'bg-rose-600 text-white border-rose-700'
                        : 'text-red-300 bg-red-950/80 border-red-700/70'
                    }`}
                  >
                    -Rp {memo.actualLoss} Jt
                  </span>
                </div>

                <p className={`text-xs font-semibold leading-snug ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                  {isPro ? memo.scheme.headline : memo.simpleSummary ?? item.body}
                </p>

                {isPro && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {memo.divisionChain.map((div) => (
                      <span
                        key={div}
                        className={`text-[10px] font-mono-ledger font-bold px-2 py-0.5 rounded border ${
                          isLight
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                        }`}
                      >
                        {div}
                      </span>
                    ))}
                    {(memo.wasBlockedByCutoff || memo.dualControlHalved) && (
                      <span
                        className={`ml-auto inline-flex items-center gap-1 text-[10px] font-mono-ledger rounded px-2 py-0.5 border ${
                          isLight
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'text-emerald-300 bg-emerald-950/60 border-emerald-700/60'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {memo.dualControlHalved ? 'Kasir Tahan 50%' : 'Kasir Gagalkan Fitnah'}
                      </span>
                    )}
                  </div>
                )}

                {memo.framedLeadPlayerName && (
                  <div
                    className={`flex items-center gap-1.5 text-[11px] font-semibold rounded px-2 py-1 border ${
                      isLight
                        ? 'bg-amber-100/90 text-amber-950 border-amber-300'
                        : 'text-amber-200 bg-amber-950/50 border-amber-700/60'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      Tanda tangan{' '}
                      <strong>
                        {memo.framedLeadPlayerSeat ? `#${memo.framedLeadPlayerSeat} ` : ''}
                        {memo.framedLeadPlayerName.replace(' (Bot)', '')}
                      </strong>{' '}
                      terlihat aneh.
                    </span>
                  </div>
                )}
              </article>
            );
          }

          if (item.kind === 'PRIVATE_REPORT') {
            return (
              <article
                key={item.id}
                className={`animate-msg-in rounded-lg border px-2.5 py-2 flex items-start gap-2 ${
                  item.isUrgent
                    ? isLight
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-red-950/40 border-red-700/70 text-red-100'
                    : isLight
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-slate-900/85 border-sky-800/70 text-slate-100'
                }`}
              >
                <Lock
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    item.isUrgent
                      ? isLight
                        ? 'text-rose-600'
                        : 'text-red-400'
                      : isLight
                      ? 'text-sky-600'
                      : 'text-sky-400'
                  }`}
                />
                <div className="text-xs leading-snug">
                  <span className="font-mono-ledger font-bold mr-1.5">{item.title}:</span>
                  <span className="font-medium">{item.body}</span>
                </div>
              </article>
            );
          }

          if (item.kind === 'SIDAK_REVEAL') {
            return (
              <article
                key={item.id}
                className={`animate-msg-in rounded-lg border px-2.5 py-2 space-y-0.5 ${
                  isLight
                    ? 'bg-amber-50 border-amber-400 text-amber-950'
                    : 'border-amber-500/80 bg-amber-950/40 text-amber-100'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 text-[11px] font-mono-ledger font-bold ${
                    isLight ? 'text-amber-800' : 'text-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{item.title ?? 'CEK ABSEN HRD'}</span>
                </div>
                <p className="text-xs font-medium leading-snug">{item.body}</p>
              </article>
            );
          }

          if (item.kind === 'VOTE_RESULT') {
            return (
              <article
                key={item.id}
                className={`animate-msg-in rounded-lg border px-2.5 py-2 space-y-0.5 ${
                  item.isUrgent
                    ? isLight
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-red-950/40 border-red-700/70 text-slate-100'
                    : isLight
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-emerald-950/35 border-emerald-700/70 text-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono-ledger font-bold">
                  <Gavel className={`w-3.5 h-3.5 ${isLight ? 'text-rose-600' : 'text-amber-400'}`} />
                  <span>HASIL VOTING • HARI {item.day}</span>
                </div>
                <p className="text-xs font-semibold leading-snug">{item.body}</p>
              </article>
            );
          }

          if (item.kind === 'CHAT') {
            const mentionedMe =
              item.senderId !== localPlayerId &&
              isMentioningPlayer(item.body, localPlayerSeat, localPlayerName, allPlayerNames);
            return (
              <div
                key={item.id}
                className={`animate-msg-in rounded-lg border px-2.5 py-1.5 ${
                  mentionedMe
                    ? isLight
                      ? 'bg-pink-100/90 border-pink-300 border-l-4 border-l-rose-500 text-slate-900'
                      : 'bg-pink-950/50 border-pink-500/50 border-l-4 border-l-rose-400 text-pink-50'
                    : isLight
                    ? 'bg-white border-slate-200 text-slate-900 shadow-2xs'
                    : 'bg-slate-900/80 border-slate-800/80 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`font-heading text-xs font-extrabold ${
                      isLight ? 'text-slate-900' : 'text-amber-200'
                    }`}
                  >
                    <span
                      className={`font-mono-ledger mr-1 px-1 rounded text-[10px] ${
                        isLight ? 'bg-slate-900 text-white' : 'bg-slate-800 text-amber-300'
                      }`}
                    >
                      #{item.senderSeat}
                    </span>
                    {item.senderName?.replace(' (Bot)', '')}
                  </span>
                  <span className={`text-[10px] font-mono-ledger ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                    {item.timestamp}
                  </span>
                </div>
                <p className={`text-xs leading-snug ${mentionedMe ? '' : isLight ? 'text-slate-900' : 'text-slate-200'}`}>
                  {item.body.split(/(#\d+)/g).map((part, idx) =>
                    /^#\d+$/.test(part) ? (
                      <strong key={idx} className={isLight ? 'text-rose-600' : 'text-pink-300'}>
                        {part}
                      </strong>
                    ) : (
                      <span key={idx}>{part}</span>
                    )
                  )}
                </p>
              </div>
            );
          }

          const PhaseIcon =
            item.phase === 'NIGHT' ? Moon : item.phase === 'VOTE' ? Gavel : Sun;

          return (
            <div
              key={item.id}
              className={`animate-msg-in rounded-md px-2.5 py-1 flex items-center justify-center gap-1.5 text-[11px] font-mono-ledger font-bold ${
                isLight
                  ? 'bg-slate-200/85 text-slate-700'
                  : 'bg-slate-900/70 text-slate-400'
              }`}
            >
              <PhaseIcon className="w-3 h-3 shrink-0" />
              <span>{item.title ?? item.body}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </section>
  );
};
