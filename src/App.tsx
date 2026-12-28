import { useEffect, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { GameOverModal } from './components/GameOverModal';
import { GlossaryModal } from './components/GlossaryModal';
import { LobbyScreen } from './components/LobbyScreen';
import { PlayerGrid } from './components/PlayerGrid';
import { RoleCodexSidebar } from './components/RoleCodexSidebar';
import { RouletteWheel } from './components/RouletteWheel';
import { StreamPanel } from './components/StreamPanel';
import { TopHudBar } from './components/TopHudBar';
import { getActiveRoleIds, ROLES } from './data/roles';
import { generateBotDayMessages } from './engine/botAI';
import {
  applyHrdSidak,
  initMatch,
  initMultiplayerMatch,
  resolveNight,
  resolveNightMulti,
  resolveVote,
  resolveVoteMulti,
} from './engine/gameEngine';
import {
  getOrCreatePeerId,
  MultiplayerEvent,
  multiplayerService,
  personalizeGameState,
  RoomParticipant,
} from './services/multiplayer';
import {
  FraudSchemeId,
  GameState,
  NightActionSubmission,
  RoleId,
  StreamItem,
} from './types/game';
import { soundEngine } from './utils/sound';

export function App() {
  const [localPeerId] = useState<string>(() => getOrCreatePeerId());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [mobileCodexOpen, setMobileCodexOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedFraudSchemeId, setSelectedFraudSchemeId] = useState<FraudSchemeId | null>(null);
  const [humanAccusedHint, setHumanAccusedHint] = useState<string | null>(null);

  // Multiplayer room & sync state
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [roomStatus, setRoomStatus] = useState<string | null>(null);
  const [mpRouletteAccepted, setMpRouletteAccepted] = useState(true);
  const [mpRouletteLockedRole, setMpRouletteLockedRole] = useState<RoleId | null>(null);
  const [hasSubmittedPhaseAction, setHasSubmittedPhaseAction] = useState(false);
  const [phaseProgress, setPhaseProgress] = useState<{ submitted: number; total: number } | null>(
    null
  );

  // Host-only authoritative refs for collecting multiplayer submissions
  const gameStateRef = useRef<GameState | null>(null);
  const isRoomHostRef = useRef<boolean>(false);
  const pendingNightRef = useRef<Record<string, NightActionSubmission>>({});
  const pendingVotesRef = useRef<Record<string, string | 'ABSTAIN'>>({});
  const resolvedNightDayRef = useRef<number | null>(null);
  const resolvedVoteDayRef = useRef<number | null>(null);
  const soloActionLockRef = useRef(false);
  const botTimersRef = useRef<number[]>([]);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    isRoomHostRef.current = isRoomHost;
  }, [isRoomHost]);

  const clearBotTimers = () => {
    botTimersRef.current.forEach((id) => window.clearTimeout(id));
    botTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearBotTimers();
      multiplayerService.leaveRoom();
    };
  }, []);

  const broadcastStateSync = (canonical: GameState) => {
    const personalized = personalizeGameState(canonical, localPeerId);
    setGameState(personalized);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);
    pendingNightRef.current = {};
    pendingVotesRef.current = {};
    multiplayerService.sendEvent({ type: 'STATE_SYNC', state: canonical });
  };

  const hostCheckAndResolveNight = (state: GameState, force = false) => {
    if (state.phase !== 'NIGHT') return;
    if (resolvedNightDayRef.current === state.day) return;
    const aliveHumans = state.players.filter((p) => p.isAlive && p.isHuman);
    const submittedCount = Object.keys(pendingNightRef.current).length;
    const totalRequired = aliveHumans.length;

    if (!force && submittedCount < totalRequired) {
      setPhaseProgress({ submitted: submittedCount, total: totalRequired });
      multiplayerService.sendEvent({
        type: 'NIGHT_PROGRESS',
        submittedCount,
        totalRequired,
      });
      return;
    }

    resolvedNightDayRef.current = state.day;
    const next = resolveNightMulti(state, pendingNightRef.current);
    soundEngine.playMorningAlert();
    broadcastStateSync(next);
  };

  const hostCheckAndResolveVote = (state: GameState, force = false) => {
    if (state.phase !== 'VOTE') return;
    if (resolvedVoteDayRef.current === state.day) return;
    const aliveHumans = state.players.filter((p) => p.isAlive && p.isHuman);
    const submittedCount = Object.keys(pendingVotesRef.current).length;
    const totalRequired = aliveHumans.length;

    if (!force && submittedCount < totalRequired) {
      setPhaseProgress({ submitted: submittedCount, total: totalRequired });
      multiplayerService.sendEvent({
        type: 'VOTE_PROGRESS',
        submittedCount,
        totalRequired,
      });
      return;
    }

    resolvedVoteDayRef.current = state.day;
    const next = resolveVoteMulti(state, pendingVotesRef.current, humanAccusedHint);
    setHumanAccusedHint(null);
    soundEngine.playGavel();
    broadcastStateSync(next);
  };

  // Register Realtime broadcast event handler
  useEffect(() => {
    multiplayerService.setEventHandler((event: MultiplayerEvent) => {
      const curr = gameStateRef.current;

      if (event.type === 'MATCH_START') {
        clearBotTimers();
        const personalized = personalizeGameState(event.state, localPeerId);
        setGameState(personalized);
        setMpRouletteAccepted(false);
        setMpRouletteLockedRole(null);
        setHasSubmittedPhaseAction(false);
        setPhaseProgress(null);
        setSelectedFraudSchemeId(null);
        return;
      }

      if (event.type === 'STATE_SYNC') {
        const personalized = personalizeGameState(event.state, localPeerId);
        setGameState(personalized);
        setHasSubmittedPhaseAction(false);
        setPhaseProgress(null);
        setSelectedFraudSchemeId(null);
        if (event.state.phase === 'MORNING') soundEngine.playMorningAlert();
        if (event.state.phase === 'NIGHT' || event.state.phase === 'GAME_OVER') {
          soundEngine.playGavel();
        }
        return;
      }

      if (event.type === 'NIGHT_PROGRESS' || event.type === 'VOTE_PROGRESS') {
        setPhaseProgress({ submitted: event.submittedCount, total: event.totalRequired });
        return;
      }

      if (event.type === 'CHAT_MSG') {
        setGameState((prev) => {
          if (!prev) return prev;
          if (prev.stream.some((s) => s.id === event.item.id)) return prev;
          return { ...prev, stream: [...prev.stream, event.item] };
        });
        return;
      }

      if (event.type === 'RETURN_TO_LOBBY') {
        clearBotTimers();
        setGameState(null);
        setMpRouletteAccepted(true);
        setMpRouletteLockedRole(null);
        setHasSubmittedPhaseAction(false);
        setPhaseProgress(null);
        return;
      }

      // Host-only handlers for remote player submissions
      if (!isRoomHostRef.current || !curr) return;

      if (event.type === 'NIGHT_ACTION_SUBMIT' && curr.phase === 'NIGHT') {
        pendingNightRef.current[event.playerId] = event.submission;
        hostCheckAndResolveNight(curr, false);
        return;
      }

      if (event.type === 'HRD_SIDAK' && curr.phase === 'DAY') {
        const updated = applyHrdSidak(curr, event.targetId, event.actorId);
        soundEngine.playSidak();
        broadcastStateSync(updated);
        return;
      }

      if (event.type === 'VOTE_SUBMIT' && curr.phase === 'VOTE') {
        pendingVotesRef.current[event.playerId] = event.vote;
        hostCheckAndResolveVote(curr, false);
      }
    });

    return () => {
      multiplayerService.setEventHandler(null);
    };
  }, [localPeerId]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleJoinOrCreateRoom = (roomCode: string, playerName: string, asHost: boolean) => {
    const res = multiplayerService.joinRoom(
      roomCode,
      {
        id: localPeerId,
        name: playerName,
        isHost: asHost,
        joinedAt: new Date().toISOString(),
      },
      (list) => {
        setParticipants(list);
      },
      (status) => setRoomStatus(status)
    );
    if (res.ok) {
      setActiveRoomCode(roomCode);
      setIsRoomHost(asHost);
    }
    return res;
  };

  const handleLeaveRoom = () => {
    clearBotTimers();
    multiplayerService.leaveRoom();
    setActiveRoomCode(null);
    setIsRoomHost(false);
    setParticipants([]);
    setRoomStatus(null);
    setGameState(null);
  };

  const handleStartSoloMatch = (opts: {
    humanName: string;
    humanRoleId: RoleId;
    expansionEnabled: boolean;
    playerCount: number;
  }) => {
    clearBotTimers();
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setMpRouletteAccepted(true);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);
    setGameState(initMatch(opts));
  };

  const handleStartMultiplayerMatch = (opts: {
    expansionEnabled: boolean;
    playerCount: number;
  }) => {
    if (!activeRoomCode || !isRoomHost) return;
    clearBotTimers();
    pendingNightRef.current = {};
    pendingVotesRef.current = {};
    resolvedNightDayRef.current = null;
    resolvedVoteDayRef.current = null;
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);

    const canonical = initMultiplayerMatch({
      roomCode: activeRoomCode,
      participants: participants.map((p) => ({ id: p.id, name: p.name })),
      localPeerId,
      expansionEnabled: opts.expansionEnabled,
      playerCount: opts.playerCount,
    });

    setGameState(personalizeGameState(canonical, localPeerId));
    setMpRouletteAccepted(false);
    setMpRouletteLockedRole(null);
    multiplayerService.sendEvent({ type: 'MATCH_START', state: canonical });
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
    const submission: NightActionSubmission | null = human.isAlive
      ? {
          actorId: human.id,
          roleId: human.roleId,
          targetId: gameState.selectedTargetId ?? undefined,
          fraudSchemeId: selectedFraudSchemeId ?? undefined,
        }
      : null;

    if (!gameState.isMultiplayer) {
      if (soloActionLockRef.current) return;
      soloActionLockRef.current = true;
      setSelectedFraudSchemeId(null);
      setGameState((prev) => {
        if (!prev || prev.phase !== 'NIGHT') return prev;
        return resolveNight(prev, submission);
      });
      soundEngine.playMorningAlert();
      window.setTimeout(() => {
        soloActionLockRef.current = false;
      }, 400);
      return;
    }

    if (!submission) return;
    soundEngine.playClick();
    setHasSubmittedPhaseAction(true);

    if (isRoomHost) {
      pendingNightRef.current[human.id] = submission;
      hostCheckAndResolveNight(gameState, false);
    } else {
      multiplayerService.sendEvent({
        type: 'NIGHT_ACTION_SUBMIT',
        playerId: human.id,
        submission,
      });
    }
  };

  const handleForceResolveNight = () => {
    if (!gameState || !isRoomHost) return;
    hostCheckAndResolveNight(gameState, true);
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

    if (gameState.isMultiplayer) {
      broadcastStateSync(dayState);
    } else {
      setGameState(dayState);
    }

    // Stream AI bot debate messages (Host broadcasts them in Multiplayer)
    const botMsgs = generateBotDayMessages(dayState);
    botMsgs.forEach((msg, idx) => {
      const timerId = window.setTimeout(() => {
        setGameState((curr) => {
          if (!curr || curr.phase !== 'DAY' || curr.day !== dayState.day) return curr;
          if (curr.stream.some((s) => s.id === msg.id)) return curr;
          return { ...curr, stream: [...curr.stream, msg] };
        });
        if (dayState.isMultiplayer) {
          multiplayerService.sendEvent({ type: 'CHAT_MSG', item: msg });
        }
      }, 750 + idx * 1250);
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

    const item: StreamItem = {
      id: `chat-${human.id}-${Date.now()}`,
      day: gameState.day,
      phase: 'DAY',
      kind: 'CHAT',
      senderId: human.id,
      senderName: human.name,
      senderSeat: human.seat,
      body: text,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    setGameState((prev) => (prev ? { ...prev, stream: [...prev.stream, item] } : prev));
    if (gameState.isMultiplayer) {
      multiplayerService.sendEvent({ type: 'CHAT_MSG', item });
    }
  };

  const handleUseHrdSidak = () => {
    if (!gameState || !gameState.selectedTargetId) return;
    soundEngine.playSidak();

    if (!gameState.isMultiplayer) {
      setGameState(applyHrdSidak(gameState, gameState.selectedTargetId));
      return;
    }

    if (isRoomHost) {
      const updated = applyHrdSidak(
        gameState,
        gameState.selectedTargetId,
        gameState.humanPlayerId
      );
      broadcastStateSync(updated);
    } else {
      multiplayerService.sendEvent({
        type: 'HRD_SIDAK',
        actorId: gameState.humanPlayerId,
        targetId: gameState.selectedTargetId,
      });
    }
  };

  const handleProceedToVote = () => {
    if (!gameState) return;
    clearBotTimers();
    soundEngine.playClick();
    const voteState: GameState = {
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
    };

    if (gameState.isMultiplayer) {
      broadcastStateSync(voteState);
    } else {
      setGameState(voteState);
    }
  };

  const handleSubmitVote = (abstain: boolean) => {
    if (!gameState) return;
    const voteChoice = abstain ? 'ABSTAIN' : gameState.selectedTargetId ?? 'ABSTAIN';

    if (!gameState.isMultiplayer) {
      if (soloActionLockRef.current) return;
      soloActionLockRef.current = true;
      setHumanAccusedHint(null);
      setGameState((prev) => {
        if (!prev || prev.phase !== 'VOTE') return prev;
        return resolveVote(prev, voteChoice, humanAccusedHint);
      });
      soundEngine.playGavel();
      window.setTimeout(() => {
        soloActionLockRef.current = false;
      }, 400);
      return;
    }

    soundEngine.playClick();
    setHasSubmittedPhaseAction(true);

    if (isRoomHost) {
      pendingVotesRef.current[gameState.humanPlayerId] = voteChoice;
      hostCheckAndResolveVote(gameState, false);
    } else {
      multiplayerService.sendEvent({
        type: 'VOTE_SUBMIT',
        playerId: gameState.humanPlayerId,
        vote: voteChoice,
      });
    }
  };

  const handleForceResolveVote = () => {
    if (!gameState || !isRoomHost) return;
    hostCheckAndResolveVote(gameState, true);
  };

  const handlePlayAgain = () => {
    clearBotTimers();
    if (gameState?.isMultiplayer && isRoomHost) {
      multiplayerService.sendEvent({ type: 'RETURN_TO_LOBBY' });
    }
    setGameState(null);
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);
    setMpRouletteAccepted(true);
  };

  const localPlayer = gameState
    ? gameState.players.find((p) => p.id === gameState.humanPlayerId) ?? gameState.players[0]
    : null;

  return (
    <>
      {!gameState ? (
        <LobbyScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenGlossary={() => setGlossaryOpen(true)}
          onStartSoloMatch={handleStartSoloMatch}
          localPeerId={localPeerId}
          activeRoomCode={activeRoomCode}
          isRoomHost={isRoomHost}
          participants={participants}
          roomStatus={roomStatus}
          onJoinOrCreateRoom={handleJoinOrCreateRoom}
          onLeaveRoom={handleLeaveRoom}
          onStartMultiplayerMatch={handleStartMultiplayerMatch}
        />
      ) : gameState.isMultiplayer && !mpRouletteAccepted && localPlayer ? (
        /* Multiplayer Deterministic 1x-Locked Roulette Reveal */
        <div className="h-[100dvh] w-full flex flex-col items-center justify-center bg-[#0e1116] p-4">
          <div className="w-full max-w-md rounded-lg bg-[#141922] border border-[#2c384d] p-5 space-y-4 text-center shadow-2xl">
            <div>
              <span className="audit-stamp text-[10px] text-amber-400 px-2 py-0.5 rounded-sm">
                ROOM {gameState.roomCode} • PENGUNDIAN PERAN
              </span>
              <h2 className="text-lg font-extrabold text-slate-100 mt-2">
                Putar Roda Identitas Rahasiamu
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Putar roda 1x untuk membuka jabatan rahasia milikmu di sidang ini.
              </p>
            </div>

            <RouletteWheel
              roleIds={getActiveRoleIds(gameState.expansionEnabled, gameState.playerCount)}
              lockedRoleId={mpRouletteLockedRole}
              forcedRoleId={localPlayer.roleId}
              onRoleLocked={(r) => setMpRouletteLockedRole(r)}
              onAcceptAndEnter={() => setMpRouletteAccepted(true)}
            />

            {mpRouletteLockedRole && (
              <div className="p-3 rounded bg-[#10141b] border border-amber-500/70 text-left space-y-1">
                <div className="text-xs font-mono-ledger text-amber-400 font-bold">
                  {ROLES[mpRouletteLockedRole].name} ({ROLES[mpRouletteLockedRole].faction})
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {ROLES[mpRouletteLockedRole].details}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="h-[100dvh] w-full flex overflow-hidden bg-[#0e1116]">
          <RoleCodexSidebar
            expansionEnabled={gameState.expansionEnabled}
            playerCount={gameState.playerCount}
            humanRoleId={localPlayer?.roleId ?? null}
            mobileOpen={mobileCodexOpen}
            onCloseMobile={() => setMobileCodexOpen(false)}
          />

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
              localPlayerId={gameState.humanPlayerId}
              humanRoleId={localPlayer!.roleId}
              phase={gameState.phase}
              selectedTargetId={gameState.selectedTargetId}
              lockedAction={Boolean(gameState.isMultiplayer && hasSubmittedPhaseAction)}
              onSelectTarget={handleSelectTarget}
            />

            <StreamPanel items={gameState.stream} localPlayerId={gameState.humanPlayerId} />

            <ActionDock
              state={gameState}
              isMultiplayer={Boolean(gameState.isMultiplayer)}
              isHost={isRoomHost}
              hasSubmittedPhaseAction={hasSubmittedPhaseAction}
              phaseProgress={phaseProgress}
              selectedFraudSchemeId={selectedFraudSchemeId}
              onSelectFraudScheme={setSelectedFraudSchemeId}
              onSubmitNightAction={handleSubmitNightAction}
              onForceResolveNight={handleForceResolveNight}
              onProceedToDay={handleProceedToDay}
              onSendChat={handleSendChat}
              onUseHrdSidak={handleUseHrdSidak}
              onProceedToVote={handleProceedToVote}
              onSubmitVote={handleSubmitVote}
              onForceResolveVote={handleForceResolveVote}
            />
          </main>

          <GameOverModal
            state={gameState}
            isMultiplayer={Boolean(gameState.isMultiplayer)}
            isHost={isRoomHost}
            onPlayAgain={handlePlayAgain}
          />
        </div>
      )}

      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
    </>
  );
}

export default App;
