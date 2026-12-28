import { useEffect, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { GameOverModal } from './components/GameOverModal';
import { GlossaryModal } from './components/GlossaryModal';
import { LobbyScreen } from './components/LobbyScreen';
import { PlayerGrid } from './components/PlayerGrid';
import { RoleCodexSidebar } from './components/RoleCodexSidebar';
import { StreamPanel } from './components/StreamPanel';
import { TopHudBar } from './components/TopHudBar';
import { generateBotDayMessages } from './engine/botAI';
import {
  applyHrdSidak,
  initMatch,
  resolveNight,
  resolveVote,
} from './engine/gameEngine';
import { FraudSchemeId, GameState, RoleId } from './types/game';
import { soundEngine } from './utils/sound';

export function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [mobileCodexOpen, setMobileCodexOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedFraudSchemeId, setSelectedFraudSchemeId] = useState<FraudSchemeId | null>(null);
  const [humanAccusedHint, setHumanAccusedHint] = useState<string | null>(null);

  const botTimersRef = useRef<number[]>([]);

  const clearBotTimers = () => {
    botTimersRef.current.forEach((id) => window.clearTimeout(id));
    botTimersRef.current = [];
  };

  useEffect(() => {
    return () => clearBotTimers();
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleStartMatch = (opts: {
    humanName: string;
    humanRoleId: RoleId;
    expansionEnabled: boolean;
    playerCount: number;
  }) => {
    clearBotTimers();
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    const fresh = initMatch(opts);
    setGameState(fresh);
  };

  const handleSelectTarget = (playerId: string) => {
    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        selectedTargetId: prev.selectedTargetId === playerId ? null : playerId,
      };
    });
  };

  const handleSubmitNightAction = () => {
    if (!gameState) return;
    const human = gameState.players.find((p) => p.id === gameState.humanPlayerId)!;
    const submission = human.isAlive
      ? {
          actorId: human.id,
          roleId: human.roleId,
          targetId: gameState.selectedTargetId ?? undefined,
          fraudSchemeId: selectedFraudSchemeId ?? undefined,
        }
      : null;

    const next = resolveNight(gameState, submission);
    setSelectedFraudSchemeId(null);
    setGameState(next);
    soundEngine.playMorningAlert();
  };

  const handleProceedToDay = () => {
    if (!gameState) return;
    clearBotTimers();
    soundEngine.playClick();

    const dayState: GameState = {
      ...gameState,
      phase: 'DAY',
      selectedTargetId: null,
      stream: [
        ...gameState.stream,
        {
          id: `sys-day-${gameState.day}`,
          day: gameState.day,
          phase: 'DAY',
          kind: 'SYSTEM',
          title: `REKONSILIASI & DEBAT SIANG — HARI ${gameState.day}`,
          body: 'Cocokkan alibi Rantai 3 Divisi dan laporan rahasia sebelum masuk Sidang Voting PHK.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };
    setGameState(dayState);

    // Stream AI bot debate messages with natural pacing
    const botMsgs = generateBotDayMessages(dayState);
    botMsgs.forEach((msg, idx) => {
      const timerId = window.setTimeout(() => {
        setGameState((curr) => {
          if (!curr || curr.phase !== 'DAY' || curr.day !== dayState.day) return curr;
          return {
            ...curr,
            stream: [...curr.stream, msg],
          };
        });
      }, 650 + idx * 1150);
      botTimersRef.current.push(timerId);
    });
  };

  const handleSendChat = (text: string) => {
    if (!gameState) return;
    const human = gameState.players.find((p) => p.id === gameState.humanPlayerId)!;
    if (gameState.selectedTargetId) {
      setHumanAccusedHint(gameState.selectedTargetId);
    }
    soundEngine.playClick();
    setGameState({
      ...gameState,
      stream: [
        ...gameState.stream,
        {
          id: `human-chat-${Date.now()}`,
          day: gameState.day,
          phase: 'DAY',
          kind: 'CHAT',
          senderId: human.id,
          senderName: human.name,
          senderSeat: human.seat,
          body: text,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    });
  };

  const handleUseHrdSidak = () => {
    if (!gameState || !gameState.selectedTargetId) return;
    soundEngine.playSidak();
    setGameState(applyHrdSidak(gameState, gameState.selectedTargetId));
  };

  const handleProceedToVote = () => {
    if (!gameState) return;
    clearBotTimers();
    soundEngine.playClick();
    setGameState({
      ...gameState,
      phase: 'VOTE',
      selectedTargetId: null,
      stream: [
        ...gameState.stream,
        {
          id: `sys-vote-${gameState.day}`,
          day: gameState.day,
          phase: 'VOTE',
          kind: 'SYSTEM',
          title: `SIDANG OPNAME (VOTING PHK) — HARI ${gameState.day}`,
          body: 'Pilih 1 tersangka untuk di-PHK atau Abstain. Salah PHK atau seri menurunkan Opini Audit!',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    });
  };

  const handleSubmitVote = (abstain: boolean) => {
    if (!gameState) return;
    const voteChoice = abstain ? 'ABSTAIN' : gameState.selectedTargetId ?? 'ABSTAIN';
    const next = resolveVote(gameState, voteChoice, humanAccusedHint);
    setHumanAccusedHint(null);
    setGameState(next);
    soundEngine.playGavel();
  };

  const handlePlayAgain = () => {
    clearBotTimers();
    setGameState(null);
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
  };

  return (
    <>
      {!gameState ? (
        <LobbyScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenGlossary={() => setGlossaryOpen(true)}
          onStartMatch={handleStartMatch}
        />
      ) : (
        <div className="h-[100dvh] w-full flex overflow-hidden bg-[#0e1116]">
          {/* Left Side Panel: Role & Ability Codex */}
          <RoleCodexSidebar
            expansionEnabled={gameState.expansionEnabled}
            playerCount={gameState.playerCount}
            humanRoleId={
              gameState.players.find((p) => p.id === gameState.humanPlayerId)?.roleId ?? null
            }
            mobileOpen={mobileCodexOpen}
            onCloseMobile={() => setMobileCodexOpen(false)}
          />

          {/* Center Main Stage (100dvh, No Page Scroll) */}
          <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
            <TopHudBar
              day={gameState.day}
              maxDays={gameState.maxDays}
              phase={gameState.phase}
              opinion={gameState.opinion}
              cash={gameState.cash}
              muted={muted}
              onToggleMute={handleToggleMute}
              onOpenGlossary={() => setGlossaryOpen(true)}
              onOpenMobileCodex={() => setMobileCodexOpen(true)}
            />

            <PlayerGrid
              players={gameState.players}
              humanRoleId={
                gameState.players.find((p) => p.id === gameState.humanPlayerId)!.roleId
              }
              phase={gameState.phase}
              selectedTargetId={gameState.selectedTargetId}
              onSelectTarget={handleSelectTarget}
            />

            <StreamPanel items={gameState.stream} />

            <ActionDock
              state={gameState}
              selectedFraudSchemeId={selectedFraudSchemeId}
              onSelectFraudScheme={setSelectedFraudSchemeId}
              onSubmitNightAction={handleSubmitNightAction}
              onProceedToDay={handleProceedToDay}
              onSendChat={handleSendChat}
              onUseHrdSidak={handleUseHrdSidak}
              onProceedToVote={handleProceedToVote}
              onSubmitVote={handleSubmitVote}
            />
          </main>

          <GameOverModal state={gameState} onPlayAgain={handlePlayAgain} />
        </div>
      )}

      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
    </>
  );
}

export default App;
