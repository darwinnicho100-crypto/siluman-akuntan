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
import { GameButton } from './GameButton';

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

  const rowDivider = isLight
    ? '1px solid var(--garis-kertas)'
    : '1px solid var(--garis-malam)';

  return (
    <section
      aria-label="Pesan & Kejadian"
      className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {/* Archive Folder Tabs for Night Split */}
      {phase === 'NIGHT' && (
        <div
          className="shrink-0 px-2 sm:px-4 pt-2 flex items-end gap-1"
          style={{
            borderBottom: '2px solid var(--garis-malam)',
          }}
        >
          <GameButton
            variant="tab"
            size="sedang"
            theme="dark"
            active={nightTab === 'night'}
            onClick={() => setNightTab('night')}
            className="flex-1"
          >
            <Moon className="w-4 h-4 shrink-0" />
            <span>Aksi Malam</span>
          </GameButton>
          <GameButton
            variant="tab"
            size="sedang"
            theme="dark"
            active={nightTab === 'day'}
            onClick={() => setNightTab('day')}
            className="flex-1"
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>Chat Siang</span>
          </GameButton>
        </div>
      )}

      {/* Ruled Ledger Rows (NO cards wrapping every message) */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto ledger-scroll ${
          isLight ? 'ledger-ruled-light' : 'ledger-ruled-night'
        }`}
      >
        {phase === 'NIGHT' && nightTab === 'night' && (
          <div
            className="px-3 sm:px-4 py-2 text-[14px] flex items-center gap-2"
            style={{
              borderBottom: rowDivider,
              borderLeft: '4px solid var(--kuning)',
              backgroundColor: 'var(--malam-aktif)',
            }}
          >
            <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--kuning)' }} />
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
                className="px-3 sm:px-4 py-2 space-y-1"
                style={{
                  borderBottom: rowDivider,
                  borderLeft: '4px solid var(--merah)',
                  backgroundColor: isLight ? 'var(--kertas-bahaya)' : 'var(--malam-bahaya)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="flex items-center gap-2 text-[14px] font-bold"
                    style={{ color: isLight ? 'var(--merah)' : 'var(--teks-bahaya)' }}
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>{isPro ? memo.scheme.name : `Kabar Pagi • Hari ${memo.day}`}</span>
                  </div>
                  <span
                    className="font-mono-ledger text-[14px] font-bold px-2 py-0.5 rounded-[3px]"
                    style={{
                      backgroundColor: 'var(--merah)',
                      color: 'var(--putih)',
                    }}
                  >
                    -Rp {memo.actualLoss} Jt
                  </span>
                </div>

                <p className="text-[14px] font-semibold leading-snug">
                  {isPro ? memo.scheme.headline : memo.simpleSummary ?? item.body}
                </p>

                {isPro && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {memo.divisionChain.map((div) => (
                      <span
                        key={div}
                        className="text-[12px] font-mono-ledger font-bold px-2 py-0.5 rounded-[3px]"
                        style={{
                          border: isLight ? '1px solid var(--tinta)' : '1px solid var(--garis-malam)',
                        }}
                      >
                        {div}
                      </span>
                    ))}
                    {memo.dualControlHalved && (
                      <span
                        className="ml-auto inline-flex items-center gap-1 text-[12px] font-mono-ledger font-bold px-2 py-0.5 rounded-[3px]"
                        style={{
                          backgroundColor: 'var(--hijau)',
                          color: 'var(--putih)',
                        }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Kasir Tahan 50%
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          }

          if (item.kind === 'PRIVATE_REPORT') {
            return (
              <article
                key={item.id}
                className="px-3 sm:px-4 py-2 flex items-start gap-2"
                style={{
                  borderBottom: rowDivider,
                  borderLeft: item.isUrgent
                    ? '4px solid var(--merah)'
                    : '4px solid var(--hijau)',
                  backgroundColor: item.isUrgent
                    ? isLight
                      ? 'var(--kertas-bahaya)'
                      : 'var(--malam-bahaya)'
                    : isLight
                    ? 'var(--kertas-hijau)'
                    : 'var(--malam-hijau)',
                }}
              >
                <Lock
                  className="w-4 h-4 mt-0.5 shrink-0"
                  style={{
                    color: item.isUrgent
                      ? isLight
                        ? 'var(--merah)'
                        : 'var(--teks-bahaya)'
                      : isLight
                      ? 'var(--hijau)'
                      : 'var(--kuning)',
                  }}
                />
                <div className="text-[14px] leading-snug">
                  <span className="font-mono-ledger text-[12px] font-bold mr-2 uppercase">
                    {item.title}:
                  </span>
                  <span>{item.body}</span>
                </div>
              </article>
            );
          }

          if (item.kind === 'SKORSING_NOTICE') {
            return (
              <article
                key={item.id}
                className="px-3 sm:px-4 py-2 space-y-1"
                style={{
                  borderBottom: rowDivider,
                  borderLeft: '4px solid var(--kuning)',
                  backgroundColor: isLight ? 'var(--kertas-aktif)' : 'var(--malam-aktif)',
                }}
              >
                <div className="flex items-center gap-2 text-[12px] font-mono-ledger font-bold uppercase">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{item.title ?? 'SKORSING HRD'}</span>
                </div>
                <p className="text-[14px] font-semibold leading-snug">{item.body}</p>
              </article>
            );
          }

          if (item.kind === 'VOTE_RESULT') {
            return (
              <article
                key={item.id}
                className="px-3 sm:px-4 py-2 space-y-1"
                style={{
                  borderBottom: rowDivider,
                  borderLeft: item.isUrgent
                    ? '4px solid var(--merah)'
                    : '4px solid var(--hijau)',
                }}
              >
                <div className="flex items-center gap-2 text-[12px] font-mono-ledger font-bold uppercase">
                  <Gavel className="w-4 h-4 shrink-0" />
                  <span>HASIL VOTING • HARI {item.day}</span>
                </div>
                <p className="text-[14px] font-semibold leading-snug">{item.body}</p>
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
                className="px-3 sm:px-4 py-2"
                style={{
                  borderBottom: rowDivider,
                  borderLeft: mentionedMe
                    ? `4px solid ${isLight ? 'var(--sebut-garis)' : 'var(--sebut-malam-garis)'}`
                    : '4px solid transparent',
                  backgroundColor: mentionedMe
                    ? isLight
                      ? 'var(--sebut)'
                      : 'var(--sebut-malam)'
                    : 'transparent',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold flex items-center gap-1">
                    <span
                      className="font-mono-ledger text-[12px] px-1 rounded-[3px]"
                      style={{
                        backgroundColor: isLight ? 'var(--tinta)' : 'var(--kuning)',
                        color: isLight ? 'var(--putih)' : 'var(--tinta)',
                      }}
                    >
                      #{item.senderSeat}
                    </span>
                    <span>{item.senderName?.replace(' (Bot)', '')}</span>
                  </span>
                  <span
                    className="text-[12px] font-mono-ledger shrink-0"
                    style={{
                      color: isLight ? 'var(--tinta-redup)' : 'var(--teks-malam-redup)',
                    }}
                  >
                    {item.timestamp}
                  </span>
                </div>
                <p className="text-[14px] leading-snug mt-1">
                  {item.body.split(/(#\d+)/g).map((part, idx) =>
                    /^#\d+$/.test(part) ? (
                      <strong
                        key={idx}
                        className="font-mono-ledger"
                        style={{
                          color: isLight
                            ? 'var(--merah)'
                            : mentionedMe
                            ? 'var(--sebut-malam-teks)'
                            : 'var(--kuning)',
                        }}
                      >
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
              className="px-3 sm:px-4 py-1 flex items-center justify-center gap-2 text-[12px] font-mono-ledger font-bold uppercase"
              style={{
                borderBottom: rowDivider,
                backgroundColor: isLight ? 'var(--garis-kertas)' : 'var(--panel-malam)',
                color: isLight ? 'var(--tinta)' : 'var(--teks-malam-redup)',
              }}
            >
              <PhaseIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.title ?? item.body}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </section>
  );
};
