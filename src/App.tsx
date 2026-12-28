import { useEffect, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { RoleEmblem, SilumanLogo } from './components/BrandIcons';
import { GameOverModal } from './components/GameOverModal';
import { GlossaryModal } from './components/GlossaryModal';
import { LobbyScreen } from './components/LobbyScreen';
import { PhaseBanner } from './components/PhaseBanner';
import { PlayerGrid, SpeechBubbleData } from './components/PlayerGrid';
import { RoleRevealOverlay } from './components/RoleRevealOverlay';
import { RoleStrip } from './components/RoleStrip';
import { RoleCodexSidebar } from './components/RoleCodexSidebar';
import { RouletteWheel } from './components/RouletteWheel';
import { StreamPanel } from './components/StreamPanel';
import { TopHudBar } from './components/TopHudBar';
import { getActiveRoleIds, ROLES } from './data/roles';
import { chooseBotHrdSidakTarget, generateBotDayMessages } from './engine/botAI';
import {
  applyHrdSidak,
  initMatch,
  initMultiplayerMatch,
  resolveNight,
  resolveNightMulti,
  resolveVote,
  resolveVoteMulti,
  toggleReadyToVote,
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
  GamePhase,
  GameState,
  NightActionSubmission,
  RoleId,
  RuleMode,
  StreamItem,
  SuspectTag,
} from './types/game';
import { soundEngine } from './utils/sound';

const SOLO_DAY_SECONDS = 90;
const MULTI_DAY_SECONDS = 120;

function getPhaseBgClass(phase: GamePhase | undefined): string {
  switch (phase) {
    case 'NIGHT':
      return 'bg-phase-night';
    case 'MORNING':
      return 'bg-phase-morning';
    case 'DAY':
      return 'bg-phase-day';
    case 'VOTE':
      return 'bg-phase-vote';
    default:
      return 'bg-phase-lobby';
  }
}

export function App() {
  const [localPeerId] = useState<string>(() => getOrCreatePeerId());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [mobileCodexOpen, setMobileCodexOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [selectedFraudSchemeId, setSelectedFraudSchemeId] = useState<FraudSchemeId | null>(null);
  const [humanAccusedHint, setHumanAccusedHint] = useState<string | null>(null);
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [activeBubbles, setActiveBubbles] = useState<Record<string, SpeechBubbleData>>({});
  const [suspectTags, setSuspectTags] = useState<Record<string, SuspectTag>>({});
  const bubbleTimersRef = useRef<Record<string, number>>({});

  // Cinematic Phase Transition Banner
  const [bannerVisible, setBannerVisible] = useState(false);
  const lastBannerKeyRef = useRef<string>('');

  // Courtroom DAY Countdown Timer
  const [daySecondsLeft, setDaySecondsLeft] = useState<number | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const autoVoteTriggeredDayRef = useRef<number | null>(null);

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

  // Trigger dramatic phase banner on phase/day change
  useEffect(() => {
    if (!gameState || showRoleReveal || (gameState.isMultiplayer && !mpRouletteAccepted)) return;
    if (gameState.phase === 'LOBBY' || gameState.phase === 'GAME_OVER') return;
    const key = `${gameState.day}-${gameState.phase}`;
    if (lastBannerKeyRef.current !== key) {
      lastBannerKeyRef.current = key;
      setBannerVisible(true);
      const t = window.setTimeout(() => setBannerVisible(false), 1350);
      return () => window.clearTimeout(t);
    }
  }, [gameState?.day, gameState?.phase, gameState?.isMultiplayer, mpRouletteAccepted, showRoleReveal]);

  const clearBotTimers = () => {
    botTimersRef.current.forEach((id) => window.clearTimeout(id));
    botTimersRef.current = [];
  };

  const clearAllBubbles = () => {
    Object.values(bubbleTimersRef.current).forEach((id) => window.clearTimeout(id));
    bubbleTimersRef.current = {};
    setActiveBubbles({});
  };

  const showSpeechBubble = (playerId: string | undefined, text: string, id: string) => {
    if (!playerId) return;
    if (bubbleTimersRef.current[playerId]) {
      window.clearTimeout(bubbleTimersRef.current[playerId]);
    }
    setActiveBubbles((prev) => ({ ...prev, [playerId]: { id, text } }));
    bubbleTimersRef.current[playerId] = window.setTimeout(() => {
      setActiveBubbles((prev) => {
        if (prev[playerId]?.id !== id) return prev;
        const next = { ...prev };
        delete next[playerId];
        return next;
      });
    }, 6000);
  };

  useEffect(() => {
    if (gameState?.phase !== 'DAY') {
      clearAllBubbles();
    }
  }, [gameState?.phase]);

  useEffect(() => {
    return () => {
      clearBotTimers();
      clearAllBubbles();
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

  const triggerVotePhase = (curr: GameState) => {
    if (curr.phase !== 'DAY') return;
    clearBotTimers();
    soundEngine.playGavel();
    const voteState: GameState = {
      ...curr,
      phase: 'VOTE',
      dayCountdownEndAt: null,
      readyToVoteIds: [],
      selectedTargetId: null,
      stream: [
        ...curr.stream,
        {
          id: `sys-vote-${curr.day}`,
          day: curr.day,
          phase: 'VOTE',
          kind: 'SYSTEM',
          title: `VOTING PECAT • HARI ${curr.day}`,
          body: 'Waktu diskusi habis. Pilih 1 orang untuk dipecat.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };

    if (curr.isMultiplayer) {
      broadcastStateSync(voteState);
    } else {
      setGameState(voteState);
    }
  };

  // Automatic Courtroom Countdown Timer during DAY -> auto transitions to VOTE at 00:00
  useEffect(() => {
    if (!gameState || gameState.phase !== 'DAY' || !gameState.dayCountdownEndAt) {
      setDaySecondsLeft(null);
      lastTickSecondRef.current = null;
      return;
    }

    const endAt = gameState.dayCountdownEndAt;
    const currentDay = gameState.day;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setDaySecondsLeft(remaining);

      if (remaining > 0 && remaining <= 5 && lastTickSecondRef.current !== remaining) {
        lastTickSecondRef.current = remaining;
        soundEngine.playTick(880);
      }

      if (remaining <= 0 && autoVoteTriggeredDayRef.current !== currentDay) {
        autoVoteTriggeredDayRef.current = currentDay;
        const latest = gameStateRef.current;
        if (latest && latest.phase === 'DAY' && latest.day === currentDay) {
          if (!latest.isMultiplayer || isRoomHostRef.current) {
            triggerVotePhase(latest);
          }
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [gameState?.phase, gameState?.day, gameState?.dayCountdownEndAt]);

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

  useEffect(() => {
    multiplayerService.setEventHandler((event: MultiplayerEvent) => {
      const curr = gameStateRef.current;

      if (event.type === 'MATCH_START') {
        clearBotTimers();
        lastBannerKeyRef.current = '';
        autoVoteTriggeredDayRef.current = null;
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
        if (event.state.phase === 'VOTE' || event.state.phase === 'NIGHT' || event.state.phase === 'GAME_OVER') {
          soundEngine.playGavel();
        }
        return;
      }

      if (event.type === 'NIGHT_PROGRESS' || event.type === 'VOTE_PROGRESS') {
        setPhaseProgress({ submitted: event.submittedCount, total: event.totalRequired });
        return;
      }

      if (event.type === 'CHAT_MSG') {
        showSpeechBubble(event.item.senderId, event.item.body, event.item.id);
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

      if (event.type === 'READY_VOTE' && curr.phase === 'DAY') {
        const { state: updated, shouldAdvanceToVote } = toggleReadyToVote(curr, event.playerId);
        if (shouldAdvanceToVote) {
          triggerVotePhase(updated);
        } else {
          broadcastStateSync(updated);
        }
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
      (list) => setParticipants(list),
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
    ruleMode: RuleMode;
    expansionEnabled: boolean;
    playerCount: number;
  }) => {
    clearBotTimers();
    lastBannerKeyRef.current = '';
    autoVoteTriggeredDayRef.current = null;
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setMpRouletteAccepted(true);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);
    setSuspectTags({});
    clearAllBubbles();
    setShowRoleReveal(true);
    setGameState(initMatch(opts));
  };

  const handleStartMultiplayerMatch = (opts: {
    ruleMode: RuleMode;
    expansionEnabled: boolean;
    playerCount: number;
  }) => {
    if (!activeRoomCode || !isRoomHost) return;
    clearBotTimers();
    lastBannerKeyRef.current = '';
    autoVoteTriggeredDayRef.current = null;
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
      ruleMode: opts.ruleMode,
      expansionEnabled: opts.expansionEnabled,
      playerCount: opts.playerCount,
    });

    setSuspectTags({});
    clearAllBubbles();
    setShowRoleReveal(false);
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

    const durationSec = gameState.isMultiplayer ? MULTI_DAY_SECONDS : SOLO_DAY_SECONDS;
    const countdownEndAt = Date.now() + durationSec * 1000;

    const dayState: GameState = {
      ...gameState,
      phase: 'DAY',
      dayCountdownEndAt: countdownEndAt,
      readyToVoteIds: [],
      selectedTargetId: null,
      stream: [
        ...gameState.stream,
        {
          id: `sys-day-${gameState.day}`,
          day: gameState.day,
          phase: 'DAY',
          kind: 'SYSTEM',
          title: `DISKUSI (${durationSec} DETIK) • HARI ${gameState.day}`,
          body: 'Cari siapa pelakunya. Voting otomatis dibuka saat waktu habis.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };

    if (gameState.isMultiplayer) {
      broadcastStateSync(dayState);
    } else {
      setGameState(dayState);
    }

    // Schedule automatic HRD Bot Sidak Absensi on Day 2+ if HRD is an alive bot
    const botSidakPlan = chooseBotHrdSidakTarget(dayState);
    if (botSidakPlan && (!dayState.isMultiplayer || isRoomHost)) {
      const sidakTimer = window.setTimeout(() => {
        const latest = gameStateRef.current;
        if (!latest || latest.phase !== 'DAY' || latest.day !== dayState.day || latest.hrdSidakUsed) return;
        const updated = applyHrdSidak(latest, botSidakPlan.targetId, botSidakPlan.actorId);
        soundEngine.playSidak();
        if (latest.isMultiplayer) {
          broadcastStateSync(updated);
        } else {
          setGameState(updated);
        }
      }, 6500);
      botTimersRef.current.push(sidakTimer);
    }

    // Pace AI bot messages naturally across the countdown window
    const botMsgs = generateBotDayMessages(dayState);
    botMsgs.forEach((msg, idx) => {
      const delayMs = 1200 + idx * 3800;
      const timerId = window.setTimeout(() => {
        const latest = gameStateRef.current;
        if (!latest || latest.phase !== 'DAY' || latest.day !== dayState.day) return;
        showSpeechBubble(msg.senderId, msg.body, msg.id);
        setGameState((curr) => {
          if (!curr || curr.phase !== 'DAY' || curr.day !== dayState.day) return curr;
          if (curr.stream.some((s) => s.id === msg.id)) return curr;
          return { ...curr, stream: [...curr.stream, msg] };
        });
        if (dayState.isMultiplayer) {
          multiplayerService.sendEvent({ type: 'CHAT_MSG', item: msg });
        }
      }, delayMs);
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

    showSpeechBubble(human.id, text, item.id);
    setGameState((prev) => (prev ? { ...prev, stream: [...prev.stream, item] } : prev));
    if (gameState.isMultiplayer) {
      multiplayerService.sendEvent({ type: 'CHAT_MSG', item });
    }
  };

  const handleCycleSuspectTag = (playerId: string) => {
    const order: SuspectTag[] = ['none', 'safe', 'sus', 'evil'];
    setSuspectTags((prev) => {
      const curr = prev[playerId] ?? 'none';
      const next = order[(order.indexOf(curr) + 1) % order.length];
      return { ...prev, [playerId]: next };
    });
  };

  const handleToggleReadyVote = () => {
    if (!gameState || gameState.phase !== 'DAY') return;
    if (!gameState.isMultiplayer) {
      const { state: updated, shouldAdvanceToVote } = toggleReadyToVote(
        gameState,
        gameState.humanPlayerId
      );
      if (shouldAdvanceToVote) {
        triggerVotePhase(updated);
      } else {
        setGameState(updated);
      }
      return;
    }

    if (isRoomHost) {
      const { state: updated, shouldAdvanceToVote } = toggleReadyToVote(
        gameState,
        gameState.humanPlayerId
      );
      if (shouldAdvanceToVote) {
        triggerVotePhase(updated);
      } else {
        broadcastStateSync(updated);
      }
    } else {
      multiplayerService.sendEvent({
        type: 'READY_VOTE',
        playerId: gameState.humanPlayerId,
      });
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
      const updated = applyHrdSidak(gameState, gameState.selectedTargetId, gameState.humanPlayerId);
      broadcastStateSync(updated);
    } else {
      multiplayerService.sendEvent({
        type: 'HRD_SIDAK',
        actorId: gameState.humanPlayerId,
        targetId: gameState.selectedTargetId,
      });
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

  const dayTotalSeconds = gameState?.isMultiplayer ? MULTI_DAY_SECONDS : SOLO_DAY_SECONDS;
  const isLight =
    gameState?.phase === 'MORNING' ||
    gameState?.phase === 'DAY' ||
    gameState?.phase === 'VOTE';
  const deadRoleIds = gameState
    ? gameState.players.filter((p) => !p.isAlive).map((p) => p.roleId)
    : [];
  const syndicatePartners =
    gameState && localPlayer && ROLES[localPlayer.roleId].faction === 'HITAM'
      ? gameState.players.filter(
          (p) => p.id !== localPlayer.id && ROLES[p.roleId].faction === 'HITAM'
        )
      : [];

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
        <div className="bg-stage bg-phase-lobby h-[100dvh] w-full flex flex-col items-center justify-center p-4">
          <div className="relative z-10 w-full max-w-sm rounded-xl bg-[#0e131c]/92 backdrop-blur-md border border-slate-700/80 p-5 space-y-4 text-center shadow-2xl">
            <div className="flex flex-col items-center gap-1">
              <SilumanLogo className="w-10 h-10" />
              <div className="font-display text-base font-extrabold tracking-widest text-amber-300">
                ROOM {gameState.roomCode}
              </div>
            </div>

            <RouletteWheel
              roleIds={getActiveRoleIds(gameState.expansionEnabled, gameState.playerCount)}
              lockedRoleId={mpRouletteLockedRole}
              forcedRoleId={localPlayer.roleId}
              onRoleLocked={(r) => setMpRouletteLockedRole(r)}
              onAcceptAndEnter={() => { setMpRouletteAccepted(true); setShowRoleReveal(true); }}
            />

            {mpRouletteLockedRole && (
              <div className="animate-card-in p-3 rounded-lg bg-slate-950/85 border border-amber-500/80 flex items-start gap-3 text-left">
                <RoleEmblem roleId={mpRouletteLockedRole} className="w-9 h-9 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-heading text-sm font-bold text-slate-100">
                    {ROLES[mpRouletteLockedRole].name}
                  </div>
                  <div className="text-xs font-mono-ledger text-amber-400">
                    {ROLES[mpRouletteLockedRole].abilityName}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                    {ROLES[mpRouletteLockedRole].summary}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className={`bg-stage ${isLight ? '' : 'bg-stage-dark'} ${getPhaseBgClass(gameState.phase)} h-[100dvh] w-full flex overflow-hidden`}>
          <RoleCodexSidebar
            expansionEnabled={gameState.expansionEnabled}
            playerCount={gameState.playerCount}
            humanRoleId={localPlayer?.roleId ?? null}
            deadRoleIds={deadRoleIds}
            isLight={isLight}
            mobileOpen={mobileCodexOpen}
            onCloseMobile={() => setMobileCodexOpen(false)}
          />

          <main className="relative z-10 flex-1 min-w-0 h-full flex flex-col overflow-hidden">
            <TopHudBar
              ruleMode={gameState.ruleMode}
              day={gameState.day}
              maxDays={gameState.maxDays}
              phase={gameState.phase}
              opinion={gameState.opinion}
              wrongFires={gameState.wrongFires}
              maxWrongFires={gameState.maxWrongFires}
              cash={gameState.cash}
              muted={muted}
              isLight={isLight}
              daySecondsLeft={daySecondsLeft}
              dayTotalSeconds={dayTotalSeconds}
              onToggleMute={handleToggleMute}
              onOpenGlossary={() => setGlossaryOpen(true)}
              onOpenMobileCodex={() => setMobileCodexOpen(true)}
            />

            <RoleStrip
              expansionEnabled={gameState.expansionEnabled}
              playerCount={gameState.playerCount}
              humanRoleId={localPlayer!.roleId}
              deadRoleIds={deadRoleIds}
              isLight={isLight}
            />

            <PlayerGrid
              players={gameState.players}
              localPlayerId={gameState.humanPlayerId}
              humanRoleId={localPlayer!.roleId}
              phase={gameState.phase}
              isLight={isLight}
              selectedTargetId={gameState.selectedTargetId}
              lockedAction={Boolean(gameState.isMultiplayer && hasSubmittedPhaseAction)}
              activeBubbles={activeBubbles}
              suspectTags={suspectTags}
              onSelectTarget={handleSelectTarget}
              onCycleSuspectTag={handleCycleSuspectTag}
            />

            <StreamPanel
              items={gameState.stream}
              localPlayerId={gameState.humanPlayerId}
              localPlayerSeat={localPlayer?.seat ?? 0}
              localPlayerName={localPlayer?.name ?? ''}
              humanRoleId={localPlayer!.roleId}
              phase={gameState.phase}
              ruleMode={gameState.ruleMode}
              isLight={isLight}
            />

            <ActionDock
              state={gameState}
              isMultiplayer={Boolean(gameState.isMultiplayer)}
              isHost={isRoomHost}
              isLight={isLight}
              hasSubmittedPhaseAction={hasSubmittedPhaseAction}
              phaseProgress={phaseProgress}
              daySecondsLeft={daySecondsLeft}
              selectedFraudSchemeId={selectedFraudSchemeId}
              onSelectFraudScheme={setSelectedFraudSchemeId}
              onSubmitNightAction={handleSubmitNightAction}
              onForceResolveNight={handleForceResolveNight}
              onProceedToDay={handleProceedToDay}
              onSendChat={handleSendChat}
              onUseHrdSidak={handleUseHrdSidak}
              onToggleReadyVote={handleToggleReadyVote}
              onSubmitVote={handleSubmitVote}
              onForceResolveVote={handleForceResolveVote}
            />
          </main>

          <PhaseBanner phase={gameState.phase} day={gameState.day} visible={bannerVisible} />

          {showRoleReveal && localPlayer && (
            <RoleRevealOverlay
              roleId={localPlayer.roleId}
              partners={syndicatePartners}
              onStart={() => setShowRoleReveal(false)}
            />
          )}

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
