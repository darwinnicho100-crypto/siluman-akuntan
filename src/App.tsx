import { useEffect, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { ActionDock } from './components/ActionDock';
import { SilumanLogo } from './components/BrandIcons';
import { RoleAvatar } from './components/RoleAvatar';
import { GameOverModal } from './components/GameOverModal';
import { GlossaryModal } from './components/GlossaryModal';
import { LobbyScreen } from './components/LobbyScreen';
import { PhaseBanner } from './components/PhaseBanner';
import { PlayerGrid, SpeechBubbleData } from './components/PlayerGrid';
import { RoleRevealOverlay } from './components/RoleRevealOverlay';
import { RoleStrip } from './components/RoleStrip';
import { GameButton } from './components/GameButton';
import { RoleCodexSidebar } from './components/RoleCodexSidebar';
import { RouletteWheel } from './components/RouletteWheel';
import { StreamPanel } from './components/StreamPanel';
import { TopHudBar } from './components/TopHudBar';
import { getActiveRoleIds, PLAYER_COUNT, ROLES } from './data/roles';
import { chooseBotHrdSkorsingTarget, generateBotDayMessages } from './engine/botAI';
import {
  MIN_VOTES_TO_FIRE,
  applyHrdSkorsing,
  initMatch,
  initMultiplayerMatch,
  isValidNightAction,
  isValidVote,
  resolveNight,
  resolveNightMulti,
  resolveVote,
  resolveVoteMulti,
  shouldAdvanceReadyToVote,
  toggleReadyToVote,
} from './engine/gameEngine';
import {
  addLobbyBot,
  fillLobbyBots,
  getOrCreatePeerId,
  IncomingMultiplayerEvent,
  MAX_ROOM_PLAYERS,
  multiplayerService,
  personalizeGameState,
  reconcileLobbyBotsForHumans,
  removeLobbyBot,
  RoomParticipant,
  sanitizeStateForRecipient,
} from './services/multiplayer';
import {
  FraudSchemeId,
  GamePhase,
  GameState,
  LobbyBot,
  NightActionSubmission,
  RoleId,
  RuleMode,
  StreamItem,
  SuspectTag,
} from './types/game';
import { soundEngine } from './utils/sound';

const SOLO_DAY_SECONDS = 90;
const MULTI_DAY_SECONDS = 120;
const MULTI_VOTE_SECONDS = 45;
const GUEST_DISCONNECT_GRACE_MS = 30_000;
const HOST_SNAPSHOT_KEY = 'siluman_akuntan_host_snapshot';

const SOLO_LAST_KARYAWAN_KEY = 'siluman_akuntan_solo_last_karyawan';

interface HostSnapshot {
  roomCode: string;
  hostName: string;
  canonical: GameState;
  pendingNight: Record<string, NightActionSubmission>;
  pendingVotes: Record<string, string | 'ABSTAIN'>;
  lobbyBots?: LobbyBot[];
  previousKaryawanPeerIds?: string[];
  savedAt: number;
}

function saveHostSnapshot(snap: HostSnapshot | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!snap) {
      window.sessionStorage.removeItem(HOST_SNAPSHOT_KEY);
    } else {
      window.sessionStorage.setItem(HOST_SNAPSHOT_KEY, JSON.stringify(snap));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isValidHostSnapshot(snap: unknown): snap is HostSnapshot {
  if (!snap || typeof snap !== 'object') return false;
  const parsed = snap as Partial<HostSnapshot>;
  if (!parsed.roomCode || !parsed.canonical || parsed.canonical.phase === 'GAME_OVER') {
    return false;
  }
  const players = parsed.canonical.players;
  if (!Array.isArray(players) || players.length === 0) return false;
  for (const p of players) {
    if (!p || typeof p.roleId !== 'string') return false;
    if (p.roleId !== 'hidden' && !(p.roleId in ROLES)) {
      return false;
    }
  }
  if (parsed.pendingNight && typeof parsed.pendingNight === 'object') {
    for (const sub of Object.values(parsed.pendingNight)) {
      if (sub && typeof sub.roleId === 'string' && !(sub.roleId in ROLES)) {
        return false;
      }
    }
  }
  return true;
}

function loadHostSnapshot(): HostSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(HOST_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidHostSnapshot(parsed)) {
      window.sessionStorage.removeItem(HOST_SNAPSHOT_KEY);
      return null;
    }
    return parsed;
  } catch {
    window.sessionStorage.removeItem(HOST_SNAPSHOT_KEY);
    return null;
  }
}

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

  // Relative Countdown Timer (M9: anchored to local clock on receipt of phaseRemainingSec)
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState<number | null>(null);
  const localPhaseEndAtRef = useRef<number | null>(null);
  const lastTickSecondRef = useRef<number | null>(null);
  const autoTimeoutKeyRef = useRef<string | null>(null);

  // Multiplayer room & sync state
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [lobbyBots, setLobbyBots] = useState<LobbyBot[]>([]);
  const [lastSoloWasKaryawan, setLastSoloWasKaryawan] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(SOLO_LAST_KARYAWAN_KEY) === '1';
  });
  const [roomStatus, setRoomStatus] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [hostDisconnected, setHostDisconnected] = useState(false);
  const [mpRouletteAccepted, setMpRouletteAccepted] = useState(true);
  const [mpRouletteLockedRole, setMpRouletteLockedRole] = useState<RoleId | null>(null);
  const [hasSubmittedPhaseAction, setHasSubmittedPhaseAction] = useState(false);
  const [phaseProgress, setPhaseProgress] = useState<{ submitted: number; total: number } | null>(
    null
  );

  // Host-only canonical state (guests NEVER hold this)
  const canonicalStateRef = useRef<GameState | null>(null);
  const gameStateRef = useRef<GameState | null>(null);
  const isRoomHostRef = useRef<boolean>(false);
  const hostPeerIdRef = useRef<string | null>(null);
  const hostNameRef = useRef<string>('Host');
  const activeRoomCodeRef = useRef<string | null>(null);
  const pendingNightRef = useRef<Record<string, NightActionSubmission>>({});
  const pendingVotesRef = useRef<Record<string, string | 'ABSTAIN'>>({});
  const resolvedNightDayRef = useRef<number | null>(null);
  const resolvedVoteDayRef = useRef<number | null>(null);
  const soloActionLockRef = useRef(false);
  const proceedDayLockRef = useRef(false);
  const botTimersRef = useRef<number[]>([]);
  const scheduledDayBotDayRef = useRef<number | null>(null);
  const lobbyBotsRef = useRef<LobbyBot[]>([]);
  const participantsRef = useRef<RoomParticipant[]>([]);
  const previousKaryawanPeerIdsRef = useRef<string[]>([]);
  const disconnectedAtRef = useRef<Record<string, number>>({});
  const syncedPeersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    isRoomHostRef.current = isRoomHost;
  }, [isRoomHost]);

  useEffect(() => {
    activeRoomCodeRef.current = activeRoomCode;
  }, [activeRoomCode]);

  // Anchor local phase timer whenever phaseRemainingSec / phaseTimerSeq changes (M9)
  useEffect(() => {
    if (
      !gameState ||
      gameState.phaseRemainingSec === undefined ||
      gameState.phaseRemainingSec === null
    ) {
      localPhaseEndAtRef.current = null;
      setPhaseSecondsLeft(null);
      lastTickSecondRef.current = null;
      return;
    }
    const sec = Math.max(0, Math.round(gameState.phaseRemainingSec));
    localPhaseEndAtRef.current = Date.now() + sec * 1000;
    setPhaseSecondsLeft(sec);
    lastTickSecondRef.current = null;
  }, [gameState?.phase, gameState?.day, gameState?.phaseTimerSeq, gameState?.phaseRemainingSec]);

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

  const getCurrentRemainingSec = (canonical: GameState): number | null => {
    if (canonical.phaseRemainingSec === undefined || canonical.phaseRemainingSec === null) {
      return null;
    }
    if (localPhaseEndAtRef.current !== null) {
      return Math.max(0, Math.ceil((localPhaseEndAtRef.current - Date.now()) / 1000));
    }
    return canonical.phaseRemainingSec;
  };

  const getExcludedOfflinePlayerIds = (canonical: GameState): Set<string> => {
    const now = Date.now();
    const excluded = new Set<string>();
    for (const p of canonical.players) {
      if (!p.isHuman || !p.peerId || p.peerId === localPeerId) continue;
      const since = disconnectedAtRef.current[p.peerId];
      if (since && now - since >= GUEST_DISCONNECT_GRACE_MS) {
        excluded.add(p.id);
      }
    }
    return excluded;
  };

  const persistHostState = (canonical: GameState) => {
    if (!isRoomHostRef.current || !activeRoomCodeRef.current) return;
    if (canonical.phase === 'GAME_OVER') {
      saveHostSnapshot(null);
      return;
    }
    saveHostSnapshot({
      roomCode: activeRoomCodeRef.current,
      hostName: hostNameRef.current,
      canonical: {
        ...canonical,
        phaseRemainingSec: getCurrentRemainingSec(canonical),
      },
      pendingNight: pendingNightRef.current,
      pendingVotes: pendingVotesRef.current,
      lobbyBots: lobbyBotsRef.current,
      previousKaryawanPeerIds: previousKaryawanPeerIdsRef.current,
      savedAt: Date.now(),
    });
  };

  const sendEncryptedStateToPeer = async (
    canonical: GameState,
    peerId: string,
    eventType: 'MATCH_START' | 'STATE_SYNC'
  ) => {
    const withRemaining: GameState = {
      ...canonical,
      phaseRemainingSec: getCurrentRemainingSec(canonical),
    };
    const sanitized = sanitizeStateForRecipient(withRemaining, peerId);
    if (!sanitized) return;
    const sent = await multiplayerService.sendEncryptedTo(peerId, {
      type: eventType,
      state: sanitized,
    });
    if (sent) {
      syncedPeersRef.current.add(peerId);
    }
  };

  const broadcastStateSync = (
    canonical: GameState,
    options?: { resetSubmissions?: boolean; eventType?: 'MATCH_START' | 'STATE_SYNC' }
  ) => {
    const resetSubs = options?.resetSubmissions ?? true;
    const eventType = options?.eventType ?? 'STATE_SYNC';

    canonicalStateRef.current = canonical;
    const hostView = sanitizeStateForRecipient(canonical, localPeerId);
    if (hostView) {
      setGameState(hostView);
    }

    if (resetSubs) {
      setHasSubmittedPhaseAction(false);
      setPhaseProgress(null);
      pendingNightRef.current = {};
      pendingVotesRef.current = {};
    }

    persistHostState(canonical);

    // Send per-recipient encrypted sanitized state to every human guest
    for (const p of canonical.players) {
      if (p.isHuman && p.peerId && p.peerId !== localPeerId) {
        void sendEncryptedStateToPeer(canonical, p.peerId, eventType);
      }
    }
  };

  const triggerVotePhase = (curr: GameState) => {
    if (curr.phase !== 'DAY') return;
    clearBotTimers();
    soundEngine.playGavel();
    const voteState: GameState = {
      ...curr,
      phase: 'VOTE',
      phaseRemainingSec: curr.isMultiplayer ? MULTI_VOTE_SECONDS : null,
      phaseTotalSec: curr.isMultiplayer ? MULTI_VOTE_SECONDS : null,
      phaseTimerSeq: (curr.phaseTimerSeq ?? 0) + 1,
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
          body: `Waktu diskusi habis. Pilih 1 orang untuk dipecat (minimal ${MIN_VOTES_TO_FIRE} suara).`,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };

    if (curr.isMultiplayer) {
      broadcastStateSync(voteState);
      // If all alive non-offline humans are suspended (0 eligible human voters), resolve vote after short pause so there is no soft lock
      const excluded = getExcludedOfflinePlayerIds(voteState);
      const eligibleHumans = voteState.players.filter(
        (p) => p.isAlive && p.isHuman && p.id !== voteState.suspendedPlayerId && !excluded.has(p.id)
      );
      if (eligibleHumans.length === 0) {
        const autoVoteTimer = window.setTimeout(() => {
          const latest = canonicalStateRef.current;
          if (latest && latest.phase === 'VOTE' && latest.day === voteState.day) {
            hostCheckAndResolveVote(latest, true);
          }
        }, 1200);
        botTimersRef.current.push(autoVoteTimer);
      }
    } else {
      setGameState(voteState);
    }
  };

  const hostCheckAndResolveNight = (state: GameState, force = false) => {
    if (state.phase !== 'NIGHT') return;
    if (resolvedNightDayRef.current === state.day) return;

    const excluded = getExcludedOfflinePlayerIds(state);
    const activeAliveHumans = state.players.filter(
      (p) => p.isAlive && p.isHuman && !excluded.has(p.id)
    );
    const submittedCount = activeAliveHumans.filter(
      (p) => Boolean(pendingNightRef.current[p.id])
    ).length;
    const totalRequired = activeAliveHumans.length;

    if (!force && submittedCount < totalRequired) {
      setPhaseProgress({ submitted: submittedCount, total: totalRequired });
      persistHostState(state);
      void multiplayerService.sendPublicEvent({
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

    const excluded = getExcludedOfflinePlayerIds(state);
    const activeAliveHumans = state.players.filter(
      (p) => p.isAlive && p.isHuman && p.id !== state.suspendedPlayerId && !excluded.has(p.id)
    );
    const submittedCount = activeAliveHumans.filter(
      (p) => pendingVotesRef.current[p.id] !== undefined
    ).length;
    const totalRequired = activeAliveHumans.length;

    if (!force && submittedCount < totalRequired) {
      setPhaseProgress({ submitted: submittedCount, total: totalRequired });
      persistHostState(state);
      void multiplayerService.sendPublicEvent({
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

  // Automatic Countdown Timer for DAY, and Multiplayer NIGHT / VOTE (45s safety timer, C4 + M9)
  useEffect(() => {
    if (!gameState || localPhaseEndAtRef.current === null) {
      setPhaseSecondsLeft(null);
      return;
    }
    if (gameState.phase !== 'DAY' && gameState.phase !== 'NIGHT' && gameState.phase !== 'VOTE') {
      setPhaseSecondsLeft(null);
      return;
    }

    const currentDay = gameState.day;
    const currentPhase = gameState.phase;
    const timeoutKey = `${currentDay}-${currentPhase}`;

    const tick = () => {
      const endAt = localPhaseEndAtRef.current;
      if (endAt === null) return;
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setPhaseSecondsLeft(remaining);

      if (remaining > 0 && remaining <= 5 && lastTickSecondRef.current !== remaining) {
        lastTickSecondRef.current = remaining;
        soundEngine.playTick(880);
      }

      if (remaining <= 0 && autoTimeoutKeyRef.current !== timeoutKey) {
        autoTimeoutKeyRef.current = timeoutKey;
        const latest = isRoomHostRef.current && canonicalStateRef.current
          ? canonicalStateRef.current
          : gameStateRef.current;
        if (!latest || latest.day !== currentDay || latest.phase !== currentPhase) return;
        if (latest.isMultiplayer && !isRoomHostRef.current) return;

        if (currentPhase === 'DAY') {
          triggerVotePhase(latest);
        } else if (currentPhase === 'NIGHT' && latest.isMultiplayer) {
          hostCheckAndResolveNight(latest, true);
        } else if (currentPhase === 'VOTE' && latest.isMultiplayer) {
          hostCheckAndResolveVote(latest, true);
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [gameState?.phase, gameState?.day, gameState?.phaseTimerSeq]);

  // C4: Host monitors disconnected guests; after >30s offline they stop blocking phases
  useEffect(() => {
    if (!isRoomHost || !gameState?.isMultiplayer || gameState.phase === 'GAME_OVER') return;
    const interval = window.setInterval(() => {
      const canonical = canonicalStateRef.current;
      if (!canonical || canonical.phase === 'GAME_OVER') return;
      const excluded = getExcludedOfflinePlayerIds(canonical);
      if (excluded.size === 0) return;

      if (canonical.phase === 'NIGHT') {
        hostCheckAndResolveNight(canonical, false);
      } else if (canonical.phase === 'VOTE') {
        hostCheckAndResolveVote(canonical, false);
      } else if (canonical.phase === 'DAY' && canonical.readyToVoteIds.length > 0) {
        if (shouldAdvanceReadyToVote(canonical, excluded)) {
          triggerVotePhase(canonical);
        }
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRoomHost, gameState?.isMultiplayer, gameState?.phase]);

  // C4: Guest detects when host disconnects from presence (3s grace period)
  useEffect(() => {
    if (!gameState?.isMultiplayer || isRoomHost || gameState.phase === 'GAME_OVER') {
      setHostDisconnected(false);
      return;
    }
    const hostPresent = participants.some((p) => p.isHost);
    if (hostPresent) {
      setHostDisconnected(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setHostDisconnected(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [participants, gameState?.isMultiplayer, gameState?.phase, isRoomHost]);

  const scheduleDayBotActions = (dayState: GameState) => {
    if (dayState.phase !== 'DAY') return;
    if (dayState.isMultiplayer && !isRoomHostRef.current) return;
    if (scheduledDayBotDayRef.current === dayState.day) return;
    scheduledDayBotDayRef.current = dayState.day;

    // Schedule automatic HRD Bot Skorsing if HRD is an alive bot
    const botSkorsingPlan = chooseBotHrdSkorsingTarget(dayState);
    if (botSkorsingPlan) {
      const skorsTimer = window.setTimeout(() => {
        const latest =
          dayState.isMultiplayer && canonicalStateRef.current
            ? canonicalStateRef.current
            : gameStateRef.current;
        if (
          !latest ||
          latest.phase !== 'DAY' ||
          latest.day !== dayState.day ||
          latest.hrdSkorsingUsed
        ) {
          return;
        }
        const updated = applyHrdSkorsing(latest, botSkorsingPlan.targetId, botSkorsingPlan.actorId);
        soundEngine.playSkorsing();
        if (latest.isMultiplayer) {
          if (shouldAdvanceReadyToVote(updated, getExcludedOfflinePlayerIds(updated))) {
            triggerVotePhase(updated);
          } else {
            broadcastStateSync(updated, { resetSubmissions: false });
          }
        } else {
          setGameState(updated);
        }
      }, 6500);
      botTimersRef.current.push(skorsTimer);
    }

    // Only schedule bot chat if bot chat for this day hasn't already been sent (prevents duplicates on host reload)
    const alreadyHasBotChat = dayState.stream.some(
      (s) => s.day === dayState.day && s.id.startsWith(`bot-chat-${dayState.day}-`)
    );
    if (alreadyHasBotChat) return;

    const botMsgs = generateBotDayMessages(dayState);
    botMsgs.forEach((msg, idx) => {
      const delayMs = 1200 + idx * 3800;
      const timerId = window.setTimeout(() => {
        const latest =
          dayState.isMultiplayer && canonicalStateRef.current
            ? canonicalStateRef.current
            : gameStateRef.current;
        if (!latest || latest.phase !== 'DAY' || latest.day !== dayState.day) return;
        showSpeechBubble(msg.senderId, msg.body, msg.id);
        if (dayState.isMultiplayer && canonicalStateRef.current) {
          if (!canonicalStateRef.current.stream.some((s) => s.id === msg.id)) {
            canonicalStateRef.current = {
              ...canonicalStateRef.current,
              stream: [...canonicalStateRef.current.stream, msg],
            };
            persistHostState(canonicalStateRef.current);
          }
        }
        setGameState((curr) => {
          if (!curr || curr.phase !== 'DAY' || curr.day !== dayState.day) return curr;
          if (curr.stream.some((s) => s.id === msg.id)) return curr;
          return { ...curr, stream: [...curr.stream, msg] };
        });
        if (dayState.isMultiplayer) {
          void multiplayerService.sendPublicEvent({ type: 'CHAT_MSG', item: msg });
        }
      }, delayMs);
      botTimersRef.current.push(timerId);
    });
  };

  // Track presence updates: update hostPeerId, reconcile lobby bots when humans join, track disconnects/rejoins
  const handleParticipantsUpdate = (list: RoomParticipant[]) => {
    participantsRef.current = list;
    setParticipants(list);
    const hostP = list.find((p) => p.isHost);
    if (hostP) {
      hostPeerIdRef.current = hostP.id;
    }

    const canonical = canonicalStateRef.current;
    if (isRoomHostRef.current && !canonical) {
      const reconciled = reconcileLobbyBotsForHumans(lobbyBotsRef.current, list.length);
      if (reconciled.length !== lobbyBotsRef.current.length) {
        lobbyBotsRef.current = reconciled;
        setLobbyBots(reconciled);
      }
      void multiplayerService.sendPublicEvent({
        type: 'LOBBY_BOTS_SYNC',
        bots: reconciled,
        hostPeerId: localPeerId,
      });
      return;
    }

    if (!isRoomHostRef.current || !canonical || canonical.phase === 'GAME_OVER') return;

    const presentIds = new Set(list.map((p) => p.id));
    for (const p of canonical.players) {
      if (!p.isHuman || !p.peerId || p.peerId === localPeerId) continue;
      if (presentIds.has(p.peerId)) {
        const wasOffline = Boolean(disconnectedAtRef.current[p.peerId]);
        delete disconnectedAtRef.current[p.peerId];
        if ((wasOffline || !syncedPeersRef.current.has(p.peerId)) && multiplayerService.hasPeerKey(p.peerId)) {
          void sendEncryptedStateToPeer(canonical, p.peerId, 'STATE_SYNC');
        }
      } else if (!disconnectedAtRef.current[p.peerId]) {
        disconnectedAtRef.current[p.peerId] = Date.now();
      }
    }

    // C5: Notify any extra peer beyond 10 that the room is full
    for (const p of list) {
      if (p.id !== localPeerId && !canonical.players.some((cp) => cp.peerId === p.id)) {
        if (list.length >= MAX_ROOM_PLAYERS) {
          void multiplayerService.sendPublicEvent({ type: 'ROOM_FULL', toPeerId: p.id });
        }
      }
    }
  };

  // C4: Auto-restore host match on page reload if snapshot exists in sessionStorage
  useEffect(() => {
    const snap = loadHostSnapshot();
    if (!snap) return;

    canonicalStateRef.current = snap.canonical;
    pendingNightRef.current = snap.pendingNight ?? {};
    pendingVotesRef.current = snap.pendingVotes ?? {};
    lobbyBotsRef.current = snap.lobbyBots ?? [];
    previousKaryawanPeerIdsRef.current = snap.previousKaryawanPeerIds ?? [];
    hostNameRef.current = snap.hostName || 'Host';
    activeRoomCodeRef.current = snap.roomCode;
    isRoomHostRef.current = true;
    syncedPeersRef.current.clear();

    const hostView = sanitizeStateForRecipient(snap.canonical, localPeerId);
    if (!hostView) {
      saveHostSnapshot(null);
      return;
    }

    setLobbyBots(snap.lobbyBots ?? []);
    setActiveRoomCode(snap.roomCode);
    setIsRoomHost(true);
    setMpRouletteAccepted(true);
    setGameState(hostView);

    if (snap.canonical.phase === 'DAY') {
      scheduleDayBotActions(snap.canonical);
    }

    multiplayerService.joinRoom(
      snap.roomCode,
      {
        id: localPeerId,
        name: snap.hostName || 'Host',
        isHost: true,
        joinedAt: new Date().toISOString(),
      },
      handleParticipantsUpdate,
      (status) => setRoomStatus(status)
    );
  }, [localPeerId]);

  useEffect(() => {
    multiplayerService.setEventHandler((event: IncomingMultiplayerEvent) => {
      const canonical = canonicalStateRef.current;

      if (event.type === 'MATCH_START') {
        clearBotTimers();
        lastBannerKeyRef.current = '';
        autoTimeoutKeyRef.current = null;
        const personalized = personalizeGameState(event.state, localPeerId);
        if (!personalized) {
          // C5: Not a participant in this match — reject
          setRoomError('Room penuh (maksimal 10 pemain).');
          multiplayerService.leaveRoom();
          setActiveRoomCode(null);
          return;
        }
        setHostDisconnected(false);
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
        if (!personalized) return;
        const prev = gameStateRef.current;
        const phaseChanged =
          !prev || prev.phase !== personalized.phase || prev.day !== personalized.day;
        setHostDisconnected(false);
        setGameState(personalized);
        if (phaseChanged) {
          setHasSubmittedPhaseAction(false);
          setPhaseProgress(null);
          setSelectedFraudSchemeId(null);
          if (personalized.phase === 'MORNING') soundEngine.playMorningAlert();
          if (
            personalized.phase === 'VOTE' ||
            personalized.phase === 'NIGHT' ||
            personalized.phase === 'GAME_OVER'
          ) {
            soundEngine.playGavel();
          }
        }
        return;
      }

      if (event.type === 'LOBBY_BOTS_SYNC') {
        if (!isRoomHostRef.current) {
          if (!hostPeerIdRef.current || event.hostPeerId === hostPeerIdRef.current) {
            lobbyBotsRef.current = event.bots;
            setLobbyBots(event.bots);
          }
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
        saveHostSnapshot(null);
        canonicalStateRef.current = null;
        setGameState(null);
        setHostDisconnected(false);
        setMpRouletteAccepted(true);
        setMpRouletteLockedRole(null);
        setHasSubmittedPhaseAction(false);
        setPhaseProgress(null);
        return;
      }

      // Host-only handlers below (C3)
      if (!isRoomHostRef.current) return;

      if (event.type === 'SYNC_REQUEST') {
        if (!canonical) {
          void multiplayerService.sendPublicEvent({
            type: 'LOBBY_BOTS_SYNC',
            bots: lobbyBotsRef.current,
            hostPeerId: localPeerId,
          });
          return;
        }
        if (canonical.players.some((p) => p.peerId === event.fromPeerId)) {
          void sendEncryptedStateToPeer(canonical, event.fromPeerId, 'STATE_SYNC');
        }
        return;
      }

      if (!canonical) return;

      if (!('authenticatedFromPeerId' in event)) return;
      const actor = canonical.players.find(
        (p) => p.peerId === event.authenticatedFromPeerId && p.isAlive
      );
      if (!actor || actor.roleId === 'hidden') return;

      if (event.type === 'NIGHT_ACTION_SUBMIT' && canonical.phase === 'NIGHT') {
        const normalized: NightActionSubmission = {
          actorId: actor.id,
          roleId: actor.roleId,
          targetId: event.submission.targetId,
          fraudSchemeId: event.submission.fraudSchemeId,
          mutationGuessRole: event.submission.mutationGuessRole,
        };
        if (!isValidNightAction(canonical, actor, normalized)) return;
        pendingNightRef.current[actor.id] = normalized;
        hostCheckAndResolveNight(canonical, false);
        return;
      }

      if (event.type === 'HRD_SKORSING' && canonical.phase === 'DAY') {
        if (actor.roleId !== 'hrd_kepatuhan' || canonical.hrdSkorsingUsed) return;
        const target = canonical.players.find(
          (p) => p.id === event.targetId && p.isAlive && p.id !== actor.id
        );
        if (!target) return;
        const updated = applyHrdSkorsing(canonical, target.id, actor.id);
        soundEngine.playSkorsing();
        if (shouldAdvanceReadyToVote(updated, getExcludedOfflinePlayerIds(updated))) {
          triggerVotePhase(updated);
        } else {
          broadcastStateSync(updated, { resetSubmissions: false });
        }
        return;
      }

      if (event.type === 'READY_VOTE' && canonical.phase === 'DAY') {
        const { state: updated, shouldAdvanceToVote } = toggleReadyToVote(
          canonical,
          actor.id,
          getExcludedOfflinePlayerIds(canonical)
        );
        if (shouldAdvanceToVote) {
          triggerVotePhase(updated);
        } else {
          broadcastStateSync(updated, { resetSubmissions: false });
        }
        return;
      }

      if (event.type === 'VOTE_SUBMIT' && canonical.phase === 'VOTE') {
        if (!isValidVote(canonical, actor, event.vote)) return;
        pendingVotesRef.current[actor.id] = event.vote;
        hostCheckAndResolveVote(canonical, false);
        return;
      }

      if (event.type === 'CHAT_SUBMIT' && canonical.phase === 'DAY') {
        const trimmed = event.text.trim().slice(0, 200);
        if (!trimmed) return;
        const item: StreamItem = {
          id: `chat-${actor.id}-${Date.now()}`,
          day: canonical.day,
          phase: 'DAY',
          kind: 'CHAT',
          senderId: actor.id,
          senderName: actor.name,
          senderSeat: actor.seat,
          body: trimmed,
          timestamp: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        const updatedCanonical: GameState = {
          ...canonical,
          stream: [...canonical.stream, item],
        };
        canonicalStateRef.current = updatedCanonical;
        persistHostState(updatedCanonical);
        showSpeechBubble(actor.id, trimmed, item.id);
        setGameState((prev) =>
          prev && !prev.stream.some((s) => s.id === item.id)
            ? { ...prev, stream: [...prev.stream, item] }
            : prev
        );
        void multiplayerService.sendPublicEvent({ type: 'CHAT_MSG', item });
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
    setRoomError(null);
    if (asHost) {
      hostNameRef.current = playerName;
    }
    const res = multiplayerService.joinRoom(
      roomCode,
      {
        id: localPeerId,
        name: playerName,
        isHost: asHost,
        joinedAt: new Date().toISOString(),
      },
      handleParticipantsUpdate,
      (status) => {
        setRoomStatus(status);
        if (status === 'SUBSCRIBED' && !asHost) {
          void multiplayerService.sendPublicEvent({
            type: 'SYNC_REQUEST',
            fromPeerId: localPeerId,
          });
        }
      },
      () => {
        // C5: Room full callback
        setRoomError('Room penuh (maksimal 10 pemain).');
        setActiveRoomCode(null);
        setIsRoomHost(false);
        setParticipants([]);
        setRoomStatus(null);
        setGameState(null);
      }
    );
    if (res.ok) {
      setActiveRoomCode(roomCode);
      setIsRoomHost(asHost);
    }
    return res;
  };

  const handleLeaveRoom = () => {
    clearBotTimers();
    saveHostSnapshot(null);
    canonicalStateRef.current = null;
    disconnectedAtRef.current = {};
    syncedPeersRef.current.clear();
    multiplayerService.leaveRoom();
    lobbyBotsRef.current = [];
    participantsRef.current = [];
    previousKaryawanPeerIdsRef.current = [];
    scheduledDayBotDayRef.current = null;
    setLobbyBots([]);
    setActiveRoomCode(null);
    setIsRoomHost(false);
    setParticipants([]);
    setRoomStatus(null);
    setHostDisconnected(false);
    setGameState(null);
  };

  const handleAddLobbyBot = () => {
    if (!isRoomHostRef.current || !activeRoomCodeRef.current || canonicalStateRef.current) return;
    const next = addLobbyBot(lobbyBotsRef.current, participantsRef.current.length);
    if (next.length === lobbyBotsRef.current.length) return;
    lobbyBotsRef.current = next;
    setLobbyBots(next);
    void multiplayerService.sendPublicEvent({
      type: 'LOBBY_BOTS_SYNC',
      bots: next,
      hostPeerId: localPeerId,
    });
  };

  const handleRemoveLobbyBot = (botId: string) => {
    if (!isRoomHostRef.current || !activeRoomCodeRef.current || canonicalStateRef.current) return;
    const next = removeLobbyBot(lobbyBotsRef.current, botId);
    lobbyBotsRef.current = next;
    setLobbyBots(next);
    void multiplayerService.sendPublicEvent({
      type: 'LOBBY_BOTS_SYNC',
      bots: next,
      hostPeerId: localPeerId,
    });
  };

  const handleFillLobbyBots = () => {
    if (!isRoomHostRef.current || !activeRoomCodeRef.current || canonicalStateRef.current) return;
    const next = fillLobbyBots(lobbyBotsRef.current, participantsRef.current.length);
    lobbyBotsRef.current = next;
    setLobbyBots(next);
    void multiplayerService.sendPublicEvent({
      type: 'LOBBY_BOTS_SYNC',
      bots: next,
      hostPeerId: localPeerId,
    });
  };

  const handleStartSoloMatch = (opts: {
    humanName: string;
    humanRoleId?: RoleId;
    ruleMode: RuleMode;
  }) => {
    clearBotTimers();
    scheduledDayBotDayRef.current = null;
    saveHostSnapshot(null);
    canonicalStateRef.current = null;
    lastBannerKeyRef.current = '';
    autoTimeoutKeyRef.current = null;
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setMpRouletteAccepted(true);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);
    setSuspectTags({});
    clearAllBubbles();
    setShowRoleReveal(true);

    const nextState = initMatch({
      humanName: opts.humanName,
      humanRoleId: opts.humanRoleId,
      previousKaryawanIds: lastSoloWasKaryawan ? ['p-human'] : [],
      ruleMode: opts.ruleMode,
    });

    const humanGotKaryawan =
      nextState.players.find((p) => p.id === nextState.humanPlayerId)?.roleId === 'karyawan';
    setLastSoloWasKaryawan(humanGotKaryawan);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SOLO_LAST_KARYAWAN_KEY, humanGotKaryawan ? '1' : '0');
    }

    setGameState(nextState);
  };

  const handleStartMultiplayerMatch = (opts: { ruleMode: RuleMode }) => {
    if (!activeRoomCode || !isRoomHost) return;
    const currentHumans = participantsRef.current.slice(0, MAX_ROOM_PLAYERS);
    const currentBots = lobbyBotsRef.current;
    if (currentHumans.length + currentBots.length !== PLAYER_COUNT) return;

    clearBotTimers();
    scheduledDayBotDayRef.current = null;
    lastBannerKeyRef.current = '';
    autoTimeoutKeyRef.current = null;
    pendingNightRef.current = {};
    pendingVotesRef.current = {};
    resolvedNightDayRef.current = null;
    resolvedVoteDayRef.current = null;
    disconnectedAtRef.current = {};
    syncedPeersRef.current.clear();
    setSelectedFraudSchemeId(null);
    setHumanAccusedHint(null);
    setHasSubmittedPhaseAction(false);
    setPhaseProgress(null);

    const canonical = initMultiplayerMatch({
      roomCode: activeRoomCode,
      participants: currentHumans.map((p) => ({
        id: p.id,
        name: p.name,
      })),
      bots: currentBots,
      localPeerId,
      ruleMode: opts.ruleMode,
      previousKaryawanPeerIds: previousKaryawanPeerIdsRef.current,
    });

    previousKaryawanPeerIdsRef.current = canonical.players
      .filter((p) => p.isHuman && p.peerId && p.roleId === 'karyawan')
      .map((p) => p.peerId!);

    setSuspectTags({});
    clearAllBubbles();
    setShowRoleReveal(false);
    setMpRouletteAccepted(false);
    setMpRouletteLockedRole(null);
    broadcastStateSync(canonical, { resetSubmissions: true, eventType: 'MATCH_START' });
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

  const handleSubmitNightAction = (mutationGuessRole?: RoleId) => {
    if (!gameState) return;
    const human = gameState.players.find((p) => p.id === gameState.humanPlayerId);
    if (!human || human.roleId === 'hidden') return;
    const submission: NightActionSubmission | null = human.isAlive
      ? {
          actorId: human.id,
          roleId: human.roleId,
          targetId: gameState.selectedTargetId ?? undefined,
          fraudSchemeId: selectedFraudSchemeId ?? undefined,
          mutationGuessRole,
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

    if (isRoomHost && canonicalStateRef.current) {
      if (!isValidNightAction(canonicalStateRef.current, human, submission)) return;
      pendingNightRef.current[human.id] = submission;
      hostCheckAndResolveNight(canonicalStateRef.current, false);
    } else if (hostPeerIdRef.current) {
      void multiplayerService.sendEncryptedTo(hostPeerIdRef.current, {
        type: 'NIGHT_ACTION_SUBMIT',
        submission,
      });
    }
  };

  const handleForceResolveNight = () => {
    if (!isRoomHost || !canonicalStateRef.current) return;
    hostCheckAndResolveNight(canonicalStateRef.current, true);
  };

  const handleProceedToDay = () => {
    // M6: double-click guard
    if (proceedDayLockRef.current) return;
    const baseState =
      gameState?.isMultiplayer && isRoomHost && canonicalStateRef.current
        ? canonicalStateRef.current
        : gameState;
    if (!baseState || baseState.phase !== 'MORNING') return;

    proceedDayLockRef.current = true;
    window.setTimeout(() => {
      proceedDayLockRef.current = false;
    }, 500);

    clearBotTimers();
    soundEngine.playClick();

    const durationSec = baseState.isMultiplayer ? MULTI_DAY_SECONDS : SOLO_DAY_SECONDS;

    const dayState: GameState = {
      ...baseState,
      phase: 'DAY',
      phaseRemainingSec: durationSec,
      phaseTotalSec: durationSec,
      phaseTimerSeq: (baseState.phaseTimerSeq ?? 0) + 1,
      readyToVoteIds: [],
      selectedTargetId: null,
      stream: [
        ...baseState.stream,
        {
          id: `sys-day-${baseState.day}`,
          day: baseState.day,
          phase: 'DAY',
          kind: 'SYSTEM',
          title: `DISKUSI (${durationSec} DETIK) • HARI ${baseState.day}`,
          body: 'Cari siapa pelakunya. Voting otomatis dibuka saat waktu habis.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    };

    if (baseState.isMultiplayer) {
      broadcastStateSync(dayState);
    } else {
      setGameState(dayState);
    }

    scheduleDayBotActions(dayState);
  };

  const handleSendChat = (text: string) => {
    if (!gameState || gameState.phase !== 'DAY') return;
    const human = gameState.players.find((p) => p.id === gameState.humanPlayerId);
    if (!human || !human.isAlive) return;
    const trimmed = text.trim().slice(0, 200);
    if (!trimmed) return;

    if (gameState.selectedTargetId) {
      setHumanAccusedHint(gameState.selectedTargetId);
    }
    soundEngine.playClick();

    if (gameState.isMultiplayer && !isRoomHost) {
      if (hostPeerIdRef.current) {
        void multiplayerService.sendEncryptedTo(hostPeerIdRef.current, {
          type: 'CHAT_SUBMIT',
          text: trimmed,
        });
      }
      return;
    }

    const item: StreamItem = {
      id: `chat-${human.id}-${Date.now()}`,
      day: gameState.day,
      phase: 'DAY',
      kind: 'CHAT',
      senderId: human.id,
      senderName: human.name,
      senderSeat: human.seat,
      body: trimmed,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    showSpeechBubble(human.id, trimmed, item.id);
    if (gameState.isMultiplayer && canonicalStateRef.current) {
      canonicalStateRef.current = {
        ...canonicalStateRef.current,
        stream: [...canonicalStateRef.current.stream, item],
      };
      persistHostState(canonicalStateRef.current);
      void multiplayerService.sendPublicEvent({ type: 'CHAT_MSG', item });
    }
    setGameState((prev) =>
      prev && !prev.stream.some((s) => s.id === item.id)
        ? { ...prev, stream: [...prev.stream, item] }
        : prev
    );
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

    if (isRoomHost && canonicalStateRef.current) {
      const { state: updated, shouldAdvanceToVote } = toggleReadyToVote(
        canonicalStateRef.current,
        gameState.humanPlayerId,
        getExcludedOfflinePlayerIds(canonicalStateRef.current)
      );
      if (shouldAdvanceToVote) {
        triggerVotePhase(updated);
      } else {
        broadcastStateSync(updated, { resetSubmissions: false });
      }
    } else if (hostPeerIdRef.current) {
      void multiplayerService.sendEncryptedTo(hostPeerIdRef.current, {
        type: 'READY_VOTE',
      });
    }
  };

  const handleUseHrdSkorsing = () => {
    if (!gameState || !gameState.selectedTargetId) return;
    soundEngine.playSkorsing();

    if (!gameState.isMultiplayer) {
      setGameState(applyHrdSkorsing(gameState, gameState.selectedTargetId));
      return;
    }

    if (isRoomHost && canonicalStateRef.current) {
      const updated = applyHrdSkorsing(
        canonicalStateRef.current,
        gameState.selectedTargetId,
        gameState.humanPlayerId
      );
      if (shouldAdvanceReadyToVote(updated, getExcludedOfflinePlayerIds(updated))) {
        triggerVotePhase(updated);
      } else {
        broadcastStateSync(updated, { resetSubmissions: false });
      }
    } else if (hostPeerIdRef.current) {
      void multiplayerService.sendEncryptedTo(hostPeerIdRef.current, {
        type: 'HRD_SKORSING',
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

    if (isRoomHost && canonicalStateRef.current) {
      const actor = canonicalStateRef.current.players.find(
        (p) => p.id === gameState.humanPlayerId
      );
      if (actor && isValidVote(canonicalStateRef.current, actor, voteChoice)) {
        pendingVotesRef.current[gameState.humanPlayerId] = voteChoice;
        hostCheckAndResolveVote(canonicalStateRef.current, false);
      }
    } else if (hostPeerIdRef.current) {
      void multiplayerService.sendEncryptedTo(hostPeerIdRef.current, {
        type: 'VOTE_SUBMIT',
        vote: voteChoice,
      });
    }
  };

  const handleForceResolveVote = () => {
    if (!isRoomHost || !canonicalStateRef.current) return;
    hostCheckAndResolveVote(canonicalStateRef.current, true);
  };

  const handlePlayAgain = () => {
    clearBotTimers();
    scheduledDayBotDayRef.current = null;
    saveHostSnapshot(null);
    canonicalStateRef.current = null;
    if (gameState?.isMultiplayer && isRoomHost) {
      void multiplayerService.sendPublicEvent({ type: 'RETURN_TO_LOBBY' });
      void multiplayerService.sendPublicEvent({
        type: 'LOBBY_BOTS_SYNC',
        bots: lobbyBotsRef.current,
        hostPeerId: localPeerId,
      });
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
  const localRoleId: RoleId | null =
    localPlayer && localPlayer.roleId !== 'hidden' ? localPlayer.roleId : null;

  const phaseTotalSeconds =
    gameState?.phaseTotalSec ??
    (gameState?.isMultiplayer ? MULTI_DAY_SECONDS : SOLO_DAY_SECONDS);
  const isLight =
    gameState?.phase === 'MORNING' ||
    gameState?.phase === 'DAY' ||
    gameState?.phase === 'VOTE';
  const deadRoleIds: RoleId[] = gameState
    ? gameState.players
        .filter((p): p is typeof p & { roleId: RoleId } => !p.isAlive && p.roleId !== 'hidden')
        .map((p) => p.roleId)
    : [];
  const syndicatePartners =
    gameState && localPlayer && localRoleId && ROLES[localRoleId].faction === 'HITAM'
      ? gameState.players.filter(
          (p) =>
            p.id !== localPlayer.id &&
            p.roleId !== 'hidden' &&
            ROLES[p.roleId].faction === 'HITAM'
        )
      : [];

  return (
    <>
      {!gameState ? (
        <LobbyScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenGlossary={() => setGlossaryOpen(true)}
          disallowKaryawanRandom={lastSoloWasKaryawan}
          onStartSoloMatch={handleStartSoloMatch}
          localPeerId={localPeerId}
          activeRoomCode={activeRoomCode}
          isRoomHost={isRoomHost}
          participants={participants}
          lobbyBots={lobbyBots}
          roomStatus={roomStatus}
          roomError={roomError}
          onJoinOrCreateRoom={handleJoinOrCreateRoom}
          onLeaveRoom={handleLeaveRoom}
          onAddLobbyBot={handleAddLobbyBot}
          onRemoveLobbyBot={handleRemoveLobbyBot}
          onFillLobbyBots={handleFillLobbyBots}
          onStartMultiplayerMatch={handleStartMultiplayerMatch}
        />
      ) : gameState.isMultiplayer && !mpRouletteAccepted && localPlayer && localRoleId ? (
        <div className="bg-stage bg-phase-lobby h-[100dvh] w-full flex flex-col items-center justify-center p-4">
          <div
            className="relative z-10 w-full max-w-sm rounded-[3px] p-4 space-y-4 text-center"
            style={{
              backgroundColor: 'var(--panel-malam)',
              border: '2px solid var(--garis-malam)',
              color: 'var(--teks-malam)',
            }}
          >
            <div className="flex flex-col items-center gap-1">
              <SilumanLogo className="w-10 h-10" />
              <div
                className="font-mono-ledger text-[16px] font-bold tracking-widest"
                style={{ color: 'var(--kuning)' }}
              >
                ROOM {gameState.roomCode}
              </div>
            </div>

            <RouletteWheel
              roleIds={getActiveRoleIds()}
              lockedRoleId={mpRouletteLockedRole}
              forcedRoleId={localRoleId}
              onRoleLocked={(r) => setMpRouletteLockedRole(r)}
              onAcceptAndEnter={() => {
                setMpRouletteAccepted(true);
                setShowRoleReveal(true);
              }}
            />

            {mpRouletteLockedRole && (
              <div
                className="p-3 rounded-[3px] flex items-start gap-3 text-left"
                style={{
                  backgroundColor: 'var(--malam-aktif)',
                  border: '2px solid var(--kuning)',
                }}
              >
                <RoleAvatar roleId={mpRouletteLockedRole} variant="icon" className="w-12 h-12 rounded-[3px] shrink-0 mt-0.5 border border-[var(--tinta)]" />
                <div className="min-w-0">
                  <div className="text-[16px] font-bold">
                    {ROLES[mpRouletteLockedRole].name}
                  </div>
                  <div
                    className="text-[12px] font-mono-ledger font-semibold"
                    style={{ color: 'var(--kuning)' }}
                  >
                    {ROLES[mpRouletteLockedRole].abilityName}
                  </div>
                  <p className="text-[14px] leading-snug mt-1">
                    {ROLES[mpRouletteLockedRole].summary}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className={`bg-stage ${isLight ? '' : 'bg-stage-dark'} ${getPhaseBgClass(
            gameState.phase
          )} h-[100dvh] w-full flex overflow-hidden`}
        >
          <RoleCodexSidebar
            humanRoleId={localRoleId}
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
              daySecondsLeft={phaseSecondsLeft}
              dayTotalSeconds={phaseTotalSeconds}
              onToggleMute={handleToggleMute}
              onOpenGlossary={() => setGlossaryOpen(true)}
              onOpenMobileCodex={() => setMobileCodexOpen(true)}
            />

            {hostDisconnected && (
              <div
                className="relative z-30 shrink-0 px-3 py-2 flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--merah)',
                  borderBottom: '2px solid var(--tinta)',
                  color: 'var(--putih)',
                }}
              >
                <div className="flex items-center gap-2 text-[14px] font-bold">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>Host terputus — menunggu host kembali...</span>
                </div>
                <GameButton
                  variant="garis"
                  size="sedang"
                  theme="dark"
                  onClick={handleLeaveRoom}
                  className="shrink-0"
                >
                  Keluar ke Lobi
                </GameButton>
              </div>
            )}

            {localRoleId && (
              <>
                <RoleStrip
                  humanRoleId={localRoleId}
                  deadRoleIds={deadRoleIds}
                  isLight={isLight}
                />

                <PlayerGrid
                  players={gameState.players}
                  localPlayerId={gameState.humanPlayerId}
                  humanRoleId={localRoleId}
                  phase={gameState.phase}
                  isLight={isLight}
                  selectedTargetId={gameState.selectedTargetId}
                  orangDalamTargetId={gameState.orangDalamTargetId}
                  independentTaxGuessId={gameState.independentTaxGuessId}
                  gudangProtectedId={gameState.gudangProtectedId}
                  suspendedPlayerId={gameState.suspendedPlayerId}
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
                  allPlayerNames={gameState.players.map((p) => p.name)}
                  humanRoleId={localRoleId}
                  phase={gameState.phase}
                  ruleMode={gameState.ruleMode}
                  isLight={isLight}
                />

                <ActionDock
                  state={gameState}
                  isMultiplayer={Boolean(gameState.isMultiplayer)}
                  isRoomHost={isRoomHost}
                  isLight={isLight}
                  hasSubmittedPhaseAction={hasSubmittedPhaseAction}
                  phaseProgress={phaseProgress}
                  selectedFraudSchemeId={selectedFraudSchemeId}
                  onSelectFraudScheme={setSelectedFraudSchemeId}
                  onSubmitNightAction={handleSubmitNightAction}
                  onForceResolveNight={handleForceResolveNight}
                  onProceedToDay={handleProceedToDay}
                  onSendChat={handleSendChat}
                  onUseHrdSkorsing={handleUseHrdSkorsing}
                  onToggleReadyVote={handleToggleReadyVote}
                  onSubmitVote={handleSubmitVote}
                  onForceResolveVote={handleForceResolveVote}
                />
              </>
            )}
          </main>

          <PhaseBanner phase={gameState.phase} day={gameState.day} visible={bannerVisible} />

          {showRoleReveal && localPlayer && localRoleId && (
            <RoleRevealOverlay
              roleId={localRoleId}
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
