import React, { useEffect, useRef } from 'react';
import { AlertTriangle, FileText, Gavel, Lock, MessageSquare, ShieldCheck } from 'lucide-react';
import { StreamItem } from '../types/game';

interface StreamPanelProps {
  items: StreamItem[];
  localPlayerId: string;
}

export const StreamPanel: React.FC<StreamPanelProps> = ({ items, localPlayerId }) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Privacy filter: never display another player's private report
  const visibleItems = items.filter(
    (item) => !item.isPrivate || !item.recipientId || item.recipientId === localPlayerId
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleItems.length]);

  return (
    <section
      aria-label="Aliran Memo dan Percakapan"
      className="flex-1 min-h-0 overflow-y-auto ledger-scroll px-3 sm:px-4 py-3 space-y-2.5 bg-[#0e1116]"
    >
      {visibleItems.map((item) => {
        if (item.kind === 'MEMO' && item.memo) {
          const { memo } = item;
          return (
            <article
              key={item.id}
              className="rounded-md border border-amber-700/70 bg-[#181410] p-3 space-y-2 shadow"
            >
              <div className="flex items-center justify-between gap-2 border-b border-amber-900/50 pb-1.5">
                <div className="flex items-center gap-1.5 text-amber-400 font-mono-ledger text-xs font-bold">
                  <FileText className="w-4 h-4" />
                  <span>{item.title}</span>
                </div>
                <span className="font-mono-ledger text-xs font-bold text-red-400 bg-red-950/70 border border-red-800/70 px-2 py-0.5 rounded">
                  -Rp {memo.actualLoss} Jt
                </span>
              </div>

              <div>
                <div className="text-sm font-bold text-slate-100">
                  {memo.scheme.name}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    ({memo.scheme.englishName})
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {memo.scheme.headline} {memo.scheme.evidenceSnippet}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-900/40">
                <span className="text-[11px] font-mono-ledger text-slate-400">
                  Rantai 3 Divisi:
                </span>
                {memo.divisionChain.map((div) => (
                  <span
                    key={div}
                    className="text-[11px] font-mono-ledger font-semibold px-2 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-700/60"
                  >
                    {div}
                  </span>
                ))}
              </div>

              {memo.wasBlockedByCutoff && memo.cutoffSavedNote && (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-800/60 rounded px-2 py-1">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{memo.cutoffSavedNote}</span>
                </div>
              )}
            </article>
          );
        }

        if (item.kind === 'PRIVATE_REPORT') {
          return (
            <article
              key={item.id}
              className={`rounded-md border p-2.5 space-y-1 ${
                item.isUrgent
                  ? 'bg-red-950/25 border-red-800/70'
                  : 'bg-[#131924] border-sky-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-ledger">
                <span className="flex items-center gap-1.5 font-bold text-sky-300">
                  <Lock className="w-3.5 h-3.5" />
                  {item.title}
                </span>
                <span className="text-slate-500">RAHASIA</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'SIDAK_REVEAL') {
          return (
            <article
              key={item.id}
              className="rounded-md border border-amber-600/80 bg-amber-950/30 p-2.5 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-mono-ledger font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>{item.title}</span>
              </div>
              <p className="text-xs text-amber-100 leading-relaxed">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'VOTE_RESULT') {
          return (
            <article
              key={item.id}
              className={`rounded-md border p-2.5 space-y-1 ${
                item.isUrgent
                  ? 'bg-red-950/30 border-red-800/70'
                  : 'bg-emerald-950/25 border-emerald-800/70'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-mono-ledger font-bold text-slate-100">
                <Gavel className="w-3.5 h-3.5 text-amber-400" />
                <span>{item.title}</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{item.body}</p>
            </article>
          );
        }

        if (item.kind === 'CHAT') {
          return (
            <div
              key={item.id}
              className="rounded-md bg-[#141922] border border-[#222b3a] px-3 py-2 space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                  <MessageSquare className="w-3 h-3 text-slate-400" />
                  <span>
                    #{item.senderSeat} {item.senderName}
                  </span>
                </span>
                <span className="text-[10px] font-mono-ledger text-slate-500">
                  {item.timestamp}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{item.body}</p>
            </div>
          );
        }

        return (
          <div
            key={item.id}
            className="rounded bg-[#12161e] border border-[#202938] px-3 py-2 text-xs text-slate-400"
          >
            {item.title && (
              <div className="font-mono-ledger font-bold text-[11px] text-slate-200 mb-0.5">
                {item.title}
              </div>
            )}
            <p className="leading-relaxed">{item.body}</p>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </section>
  );
};
