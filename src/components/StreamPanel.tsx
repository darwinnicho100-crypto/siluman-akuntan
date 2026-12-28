import React, { useEffect, useRef } from 'react';
import { AlertTriangle, FileText, Gavel, Lock, ShieldCheck } from 'lucide-react';
import { RuleMode, StreamItem } from '../types/game';

interface StreamPanelProps {
  items: StreamItem[];
  localPlayerId: string;
  ruleMode: RuleMode;
}

export const StreamPanel: React.FC<StreamPanelProps> = ({ items, localPlayerId, ruleMode }) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isPro = ruleMode === 'pro';

  const visibleItems = items.filter(
    (item) => !item.isPrivate || !item.recipientId || item.recipientId === localPlayerId
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleItems.length]);

  return (
    <section
      aria-label="Pesan & Kejadian"
      className="relative z-10 flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-4 py-2.5 space-y-2"
    >
      {visibleItems.map((item) => {
        if (item.kind === 'MEMO' && item.memo) {
          const { memo } = item;
          return (
            <article
              key={item.id}
              className="animate-msg-in rounded-lg border border-amber-600/70 bg-[#1a140c]/90 backdrop-blur-xs p-3 space-y-2 shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-amber-400 font-heading text-xs font-bold">
                  <FileText className="w-4 h-4" />
                  <span>{isPro ? memo.scheme.name : `Kabar Pagi • Hari ${memo.day}`}</span>
                </div>
                <span className="font-mono-ledger text-xs font-bold text-red-300 bg-red-950/80 border border-red-700/70 px-2 py-0.5 rounded">
                  -Rp {memo.actualLoss} Jt
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-snug">
                {isPro ? memo.scheme.headline : memo.simpleSummary ?? item.body}
              </p>

              {isPro && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {memo.divisionChain.map((div) => (
                    <span
                      key={div}
                      className="text-[10px] font-mono-ledger font-bold px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-700/60"
                    >
                      {div}
                    </span>
                  ))}
                  {(memo.wasBlockedByCutoff || memo.dualControlHalved) && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-mono-ledger text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 rounded px-2 py-0.5">
                      <ShieldCheck className="w-3 h-3" />
                      {memo.dualControlHalved ? 'Kasir Tahan 50%' : 'Kasir Gagalkan Fitnah'}
                    </span>
                  )}
                </div>
              )}

              {memo.framedLeadPlayerName && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-200 bg-amber-950/50 border border-amber-700/60 rounded px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Ada bekas tanda tangan mencurigakan atas nama{' '}
                    <strong>{memo.framedLeadPlayerName.replace(' (Bot)', '')}</strong>.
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
              className={`animate-msg-in rounded-lg border p-2.5 space-y-1 backdrop-blur-xs ${
                item.isUrgent
                  ? 'bg-red-950/35 border-red-700/70'
                  : 'bg-slate-900/80 border-sky-800/70'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-mono-ledger font-bold text-sky-300">
                <Lock className="w-3.5 h-3.5" />
                <span>{item.title}</span>
              </div>
              <p className="text-xs text-slate-200 leading-snug">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'SIDAK_REVEAL') {
          return (
            <article
              key={item.id}
              className="animate-msg-in rounded-lg border border-amber-500/80 bg-amber-950/40 p-2.5 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-mono-ledger font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>{item.title ?? 'CEK ABSEN HRD'}</span>
              </div>
              <p className="text-xs text-amber-100 leading-snug">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'VOTE_RESULT') {
          return (
            <article
              key={item.id}
              className={`animate-msg-in rounded-lg border p-2.5 space-y-1 ${
                item.isUrgent
                  ? 'bg-red-950/40 border-red-700/70'
                  : 'bg-emerald-950/35 border-emerald-700/70'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-display font-bold tracking-wide text-slate-100">
                <Gavel className="w-3.5 h-3.5 text-amber-400" />
                <span>HASIL VOTING • HARI {item.day}</span>
              </div>
              <p className="text-xs text-slate-200 leading-snug">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'CHAT') {
          return (
            <div
              key={item.id}
              className="animate-msg-in rounded-lg bg-slate-900/80 border border-slate-800/80 px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="font-heading text-xs font-bold text-amber-200">
                  #{item.senderSeat} {item.senderName?.replace(' (Bot)', '')}
                </span>
                <span className="text-[10px] font-mono-ledger text-slate-500">
                  {item.timestamp}
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-snug">{item.body}</p>
            </div>
          );
        }

        return (
          <div
            key={item.id}
            className="animate-msg-in text-center py-1 text-[11px] font-mono-ledger text-slate-400"
          >
            — {item.title ?? item.body} —
          </div>
        );
      })}
      <div ref={bottomRef} />
    </section>
  );
};
