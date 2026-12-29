import { BOT_PROFILES } from '../data/botNames';
import { EMERGENCY_SKIM_SCHEME, FRAUD_SCHEMES } from '../data/fraudSchemes';
import { ALL_ROLE_IDS, PLAYER_COUNT, ROLES } from '../data/roles';
import {
  AuditOpinion,
  FraudScheme,
  FraudSchemeId,
  GameState,
  LobbyBot,
  MatchLogEntry,
  MorningMemo,
  NightActionSubmission,
  Player,
  PrivateReport,
  RoleDefinition,
  RoleId,
  RuleMode,
  StreamItem,
  VoteTally,
  WinnerInfo,
} from '../types/game';
import {
  chooseBotVote,
  chooseSyndicateFallbackScheme,
  generateBotNightAction,
  RngFn,
} from './botAI';

// A player is fired only with a unique top vote of at least this many votes (applies to everyone).
export const MIN_VOTES_TO_FIRE = 3;

/** Standar Audit SA 700 / SA 705 (Mode Pro) */
const OPINION_ORDER: AuditOpinion[] = ['WTP', 'WDP', 'TW', 'TMP'];

const BASIC_THEFT_SCHEME: FraudScheme = {
  id: 'karyawan_hantu',
  name: 'Bobol Kas Kantor',
  englishName: 'Cash Theft',
  cashLoss: 250,
  expensePost: 'Kas Kantor',
  bankAccountDetail: 'Rekening Kantor (01:30 WIB)',
  divisionChain: ['HRD', 'Kasir', 'Auditor'],
  headline: 'Semalam kas kantor dibobol Rp 250 Jt.',
  evidenceSnippet: 'Ada transaksi mencurigakan di tengah malam.',
};

const HUMAN_AVATAR_COLORS = [
  '#d97706',
  '#2563eb',
  '#059669',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#ca8a04',
  '#0d9488',
  '#ea580c',
];

function roleOf(p: Player): RoleDefinition {
  if (p.roleId === 'hidden') {
    throw new Error(`Cannot resolve hidden role for player ${p.id}`);
  }
  return ROLES[p.roleId];
}

export function degradeOpinion(current: AuditOpinion): AuditOpinion {
  const idx = OPINION_ORDER.indexOf(current);
  if (idx < 0 || idx >= OPINION_ORDER.length - 1) return 'TMP';
  return OPINION_ORDER[idx + 1];
}

function nowTime(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function cleanName(name: string): string {
  return name.replace(' (Bot)', '');
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'PG';
  return (
    cleaned
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || 'PG'
  );
}

function shuffle<T>(arr: T[], rng: RngFn): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isValidNightAction(
  state: GameState,
  actor: Player,
  submission: NightActionSubmission
): boolean {
  if (state.phase !== 'NIGHT') return false;
  if (!actor.isAlive || actor.roleId === 'hidden') return false;
  const role = ROLES[actor.roleId];

  if (role.choosesFraudScheme) {
    if (state.ruleMode === 'pro' && submission.fraudSchemeId) {
      return Boolean(FRAUD_SCHEMES[submission.fraudSchemeId]);
    }
    return true;
  }

  if (!role.needsNightTarget) {
    return true;
  }

  if (!submission.targetId) return false;
  const target = state.players.find((p) => p.id === submission.targetId && p.isAlive);
  if (!target) return false;

  if (actor.roleId !== 'kasir_utama' && target.id === actor.id) {
    return false;
  }

  // Orang Dalam cannot mark any Koruptor teammate, and Surat Mutasi Palsu rules apply
  if (actor.roleId === 'orang_dalam') {
    if (target.roleId !== 'hidden' && ROLES[target.roleId].faction === 'HITAM') {
      return false;
    }
    if (submission.mutationGuessRole !== undefined) {
      if (state.day < 2 || state.orangDalamMutationUsed) return false;
      if (!(submission.mutationGuessRole in ROLES)) return false;
      if (ROLES[submission.mutationGuessRole].faction === 'HITAM') return false;
    }
  }

  return true;
}

export function isValidVote(
  state: GameState,
  voter: Player,
  vote: string | 'ABSTAIN'
): boolean {
  if (state.phase !== 'VOTE') return false;
  if (!voter.isAlive) return false;
  if (state.suspendedPlayerId === voter.id) return false;
  if (vote === 'ABSTAIN') return true;
  if (vote === voter.id) return false;
  const target = state.players.find((p) => p.id === vote && p.isAlive);
  return Boolean(target);
}

export interface InitMatchOptions {
  humanName?: string;
  humanRoleId?: RoleId;
  previousKaryawanIds?: string[];
  ruleMode?: RuleMode;
  rng?: RngFn;
}

export interface MultiplayerParticipantInput {
  id: string;
  name: string;
}

export interface InitMultiplayerMatchOptions {
  roomCode: string;
  participants: MultiplayerParticipantInput[];
  bots: LobbyBot[];
  localPeerId: string;
  ruleMode?: RuleMode;
  previousKaryawanPeerIds?: string[];
  rng?: RngFn;
}

export function initMatch(options: InitMatchOptions = {}): GameState {
  const rng = options.rng ?? Math.random;
  const ruleMode: RuleMode = options.ruleMode ?? 'basic';
  const prevKaryawan = new Set(options.previousKaryawanIds ?? []);

  let humanRoleId: RoleId;
  if (options.humanRoleId) {
    humanRoleId = options.humanRoleId;
  } else {
    const pool = prevKaryawan.has('p-human')
      ? ALL_ROLE_IDS.filter((r) => r !== 'karyawan')
      : ALL_ROLE_IDS;
    humanRoleId = pool[Math.floor(rng() * pool.length)];
  }

  const remainingRoles = shuffle(
    ALL_ROLE_IDS.filter((r) => r !== humanRoleId),
    rng
  );

  const botProfiles = shuffle(BOT_PROFILES, rng).slice(0, PLAYER_COUNT - 1);
  const humanName = (options.humanName ?? 'Anda').trim() || 'Anda';

  const humanPlayer: Player = {
    id: 'p-human',
    seat: 1,
    name: humanName,
    initials: getInitials(humanName),
    avatarColor: '#d97706',
    roleId: humanRoleId,
    isHuman: true,
    isAlive: true,
    firedOnDay: null,
    votesReceived: 0,
  };

  const bots: Player[] = botProfiles.map((profile, idx) => ({
    id: `p-bot-${idx + 1}`,
    seat: idx + 2,
    name: profile.name,
    initials: profile.initials,
    avatarColor: profile.avatarColor,
    roleId: remainingRoles[idx],
    isHuman: false,
    isAlive: true,
    firedOnDay: null,
    votesReceived: 0,
  }));

  const players = [humanPlayer, ...bots];
  return buildInitialState({
    players,
    humanPlayerId: humanPlayer.id,
    ruleMode,
    isMultiplayer: false,
  });
}

export function initMultiplayerMatch(options: InitMultiplayerMatchOptions): GameState {
  const rng = options.rng ?? Math.random;
  const ruleMode: RuleMode = options.ruleMode ?? 'basic';
  const humans = options.participants.slice(0, PLAYER_COUNT);
  const bots = options.bots.slice(0, Math.max(0, PLAYER_COUNT - humans.length));

  if (humans.length + bots.length !== PLAYER_COUNT) {
    throw new Error(`Game harus tepat ${PLAYER_COUNT} pemain (sekarang ${humans.length + bots.length}).`);
  }

  const assignedRoles = shuffle(ALL_ROLE_IDS, rng);
  const prevKaryawan = new Set(options.previousKaryawanPeerIds ?? []);

  // Enforce no consecutive Karyawan for humans who were Karyawan in the previous match
  const karyawanIdx = assignedRoles.indexOf('karyawan');
  if (karyawanIdx >= 0 && karyawanIdx < humans.length && prevKaryawan.has(humans[karyawanIdx].id)) {
    const swapCandidates: number[] = [];
    for (let i = 0; i < PLAYER_COUNT; i++) {
      if (i === karyawanIdx) continue;
      if (i < humans.length && prevKaryawan.has(humans[i].id)) continue;
      swapCandidates.push(i);
    }
    if (swapCandidates.length > 0) {
      const swapIdx = swapCandidates[Math.floor(rng() * swapCandidates.length)];
      [assignedRoles[karyawanIdx], assignedRoles[swapIdx]] = [
        assignedRoles[swapIdx],
        assignedRoles[karyawanIdx],
      ];
    }
  }

  const humanPlayers: Player[] = humans.map((h, idx) => ({
    id: `p-mp-${idx + 1}`,
    seat: idx + 1,
    name: h.name.trim() || `Pemain ${idx + 1}`,
    initials: getInitials(h.name || `P${idx + 1}`),
    avatarColor: HUMAN_AVATAR_COLORS[idx % HUMAN_AVATAR_COLORS.length],
    roleId: assignedRoles[idx],
    isHuman: true,
    peerId: h.id,
    isAlive: true,
    firedOnDay: null,
    votesReceived: 0,
  }));

  const botPlayers: Player[] = bots.map((bot, idx) => ({
    id: bot.id || `p-bot-${idx + 1}`,
    seat: humans.length + idx + 1,
    name: bot.name.endsWith('(Bot)') ? bot.name : `${bot.name} (Bot)`,
    initials: bot.initials || getInitials(bot.name),
    avatarColor: bot.avatarColor,
    roleId: assignedRoles[humans.length + idx],
    isHuman: false,
    isAlive: true,
    firedOnDay: null,
    votesReceived: 0,
  }));

  const players = [...humanPlayers, ...botPlayers];
  const localPlayer =
    players.find((p) => p.peerId === options.localPeerId) ?? humanPlayers[0];

  return buildInitialState({
    players,
    humanPlayerId: localPlayer.id,
    ruleMode,
    isMultiplayer: true,
    roomCode: options.roomCode,
  });
}

function buildInitialState(args: {
  players: Player[];
  humanPlayerId: string;
  ruleMode: RuleMode;
  isMultiplayer: boolean;
  roomCode?: string;
}): GameState {
  const { players, humanPlayerId, ruleMode, isMultiplayer, roomCode } = args;

  const botSuspicion: Record<string, Record<string, number>> = {};
  for (const b of players.filter((p) => !p.isHuman)) {
    botSuspicion[b.id] = {};
    for (const target of players) {
      if (target.id !== b.id) {
        botSuspicion[b.id][target.id] = 0;
      }
    }
  }

  const introItems: StreamItem[] = [
    {
      id: 'sys-start',
      day: 1,
      phase: 'NIGHT',
      kind: 'SYSTEM',
      title: isMultiplayer
        ? `GAME DIMULAI • ROOM ${roomCode}`
        : 'GAME DIMULAI',
      body:
        ruleMode === 'basic'
          ? 'Mode Dasar • Kas Rp 1.000 Jt • Batas Salah Pecat 3x • 10 pemain.'
          : 'Mode Pro • Kas Rp 1.000 Jt • Opini WTP • 10 pemain.',
      timestamp: nowTime(),
    },
  ];

  for (const hp of players.filter((p) => p.isHuman)) {
    const roleDef = roleOf(hp);
    const teamLabel =
      roleDef.faction === 'PUTIH'
        ? 'Pegawai Jujur'
        : roleDef.faction === 'HITAM'
        ? 'Tim Koruptor'
        : 'Solo Netral';

    introItems.push({
      id: `sys-id-${hp.id}`,
      day: 1,
      phase: 'NIGHT',
      kind: 'PRIVATE_REPORT',
      recipientId: hp.id,
      isPrivate: true,
      title: `PERANMU: ${roleDef.name.toUpperCase()} (${teamLabel})`,
      body: `${roleDef.abilityName} — ${roleDef.summary}`,
      timestamp: nowTime(),
    });

    if (roleDef.faction === 'HITAM') {
      const partners = players
        .filter((p) => p.id !== hp.id && roleOf(p).faction === 'HITAM')
        .map((p) => `#${p.seat} ${cleanName(p.name)} (${roleOf(p).name})`);
      if (partners.length > 0) {
        introItems.push({
          id: `sys-team-${hp.id}`,
          day: 1,
          phase: 'NIGHT',
          kind: 'PRIVATE_REPORT',
          recipientId: hp.id,
          isPrivate: true,
          title: 'TIM KORUPTOR',
          body: `Rekanmu: ${partners.join(', ')}.`,
          timestamp: nowTime(),
        });
      }
    }
  }

  const matchLog: MatchLogEntry[] = [
    {
      day: 1,
      phase: 'MULAI',
      text: `Game ${isMultiplayer ? `Main Bareng (Room ${roomCode})` : 'Solo'} dimulai (${
        ruleMode === 'basic' ? 'Mode Dasar' : 'Mode Pro'
      }, 10 pemain).`,
    },
  ];

  return {
    phase: 'NIGHT',
    ruleMode,
    day: 1,
    maxDays: 4,
    cash: 1000,
    opinion: 'WTP',
    wrongFires: 0,
    maxWrongFires: 3,
    players,
    humanPlayerId,
    isMultiplayer,
    roomCode,
    hrdSkorsingUsed: false,
    suspendedPlayerId: null,
    gudangProtectedId: null,
    orangDalamMutationUsed: false,
    phaseRemainingSec: isMultiplayer ? 45 : null,
    phaseTotalSec: isMultiplayer ? 45 : null,
    phaseTimerSeq: 1,
    readyToVoteIds: [],
    selectedTargetId: null,
    selectedFraudSchemeId: null,
    currentMemo: null,
    privateReports: [],
    stream: introItems,
    matchLog,
    lastVoteTally: null,
    winner: null,
    independentTaxGuessId: null,
    orangDalamTargetId: null,
    nightActionsHistory: {},
    botSuspicion,
  };
}

export function checkWinCondition(
  state: GameState,
  justEliminated?: Player | null
): WinnerInfo | null {
  // Konsultan Licik wins ONLY when voted out directly (justEliminated), NOT when dragged or mutated.
  if (justEliminated && justEliminated.roleId === 'konsultan_eksternal') {
    return {
      faction: 'SOLO_KONSULTAN',
      title: 'KONSULTAN LICIK MENANG SOLO!',
      reason: `${cleanName(justEliminated.name)} berhasil bikin pemain lain memecatnya lewat voting dan kabur bawa penalti kontrak!`,
      winnerPlayerIds: [justEliminated.id],
    };
  }

  const alivePlayers = state.players.filter((p) => p.isAlive);
  const aliveBlack = alivePlayers.filter((p) => roleOf(p).faction === 'HITAM');
  const aliveNonBlack = alivePlayers.filter((p) => roleOf(p).faction !== 'HITAM');

  let baseWinner: WinnerInfo | null = null;

  if (aliveBlack.length === 0) {
    baseWinner = {
      faction: 'PUTIH',
      title: 'PEGAWAI JUJUR MENANG!',
      reason: 'Semua koruptor berhasil dipecat dari kantor.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'PUTIH')
        .map((p) => p.id),
    };
  } else if (state.cash <= 0) {
    baseWinner = {
      faction: 'HITAM',
      title: 'KORUPTOR MENANG — KAS HABIS!',
      reason: 'Kas kantor ludes sampai Rp 0 Jt.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (state.wrongFires >= state.maxWrongFires || state.opinion === 'TMP') {
    baseWinner = {
      faction: 'HITAM',
      title:
        state.ruleMode === 'pro'
          ? 'KORUPTOR MENANG — OPINI TMP!'
          : 'KORUPTOR MENANG — 3X SALAH PECAT!',
      reason:
        state.ruleMode === 'pro'
          ? 'Opini Audit jatuh ke TMP (Disclaimer) karena terlalu sering salah pecat pegawai jujur.'
          : 'Terlalu sering salah pecat pegawai jujur (3/3). Kantor kehilangan kepercayaan.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (aliveBlack.length >= aliveNonBlack.length) {
    baseWinner = {
      faction: 'HITAM',
      title: 'KORUPTOR MENANG — KUASAI KANTOR!',
      reason: 'Jumlah koruptor sudah menyamai sisa pegawai lain.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (state.phase === 'VOTE' && state.day >= state.maxDays) {
    baseWinner = {
      faction: 'PUTIH',
      title: 'PEGAWAI JUJUR MENANG — KAS BERTAHAN!',
      reason: `Kas kantor masih tersisa Rp ${state.cash} Jt setelah 4 hari!`,
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'PUTIH')
        .map((p) => p.id),
    };
  }

  if (!baseWinner) return null;

  // Pemeriksa Pajak solo victory check when game ends (must be alive!)
  const taxInspector = state.players.find(
    (p) => p.roleId === 'petugas_pajak_independen' && p.isAlive
  );
  const dalang = state.players.find((p) => p.roleId === 'dalang_fraud');
  if (taxInspector && dalang && state.independentTaxGuessId === dalang.id) {
    return {
      faction: 'SOLO_PAJAK',
      title: 'PEMERIKSA PAJAK MENANG SOLO!',
      reason: `${cleanName(taxInspector.name)} menebak Bos Koruptor (${cleanName(dalang.name)}) dengan tepat dan bertahan sampai akhir!`,
      winnerPlayerIds: [taxInspector.id],
    };
  }

  return baseWinner;
}

export function shouldAdvanceReadyToVote(
  state: GameState,
  excludedPlayerIds?: Set<string>
): boolean {
  if (state.phase !== 'DAY') return false;
  const aliveHumans = state.players.filter(
    (p) =>
      p.isAlive &&
      p.isHuman &&
      p.id !== state.suspendedPlayerId &&
      (!excludedPlayerIds || !excludedPlayerIds.has(p.id))
  );
  if (aliveHumans.length === 0) return false;
  const eligibleIds = new Set(aliveHumans.map((p) => p.id));
  const activeReady = state.readyToVoteIds.filter((id) => eligibleIds.has(id)).length;
  const needed = Math.floor(aliveHumans.length / 2) + 1;
  return activeReady >= needed;
}

/**
 * Toggles a human player's "Siap Vote" vote during DAY phase.
 * Suspended voters and offline players cannot block Siap Vote.
 */
export function toggleReadyToVote(
  state: GameState,
  playerId: string,
  excludedPlayerIds?: Set<string>
): { state: GameState; shouldAdvanceToVote: boolean } {
  if (state.phase !== 'DAY') return { state, shouldAdvanceToVote: false };
  const player = state.players.find((p) => p.id === playerId && p.isAlive && p.isHuman);
  if (!player) return { state, shouldAdvanceToVote: false };
  if (state.suspendedPlayerId === playerId) return { state, shouldAdvanceToVote: false };
  if (excludedPlayerIds?.has(playerId)) return { state, shouldAdvanceToVote: false };

  const exists = state.readyToVoteIds.includes(playerId);
  const nextReady = exists
    ? state.readyToVoteIds.filter((id) => id !== playerId)
    : [...state.readyToVoteIds, playerId];

  const updated: GameState = {
    ...state,
    readyToVoteIds: nextReady,
  };

  return {
    state: updated,
    shouldAdvanceToVote: shouldAdvanceReadyToVote(updated, excludedPlayerIds),
  };
}

export function resolveNight(
  state: GameState,
  humanSubmission: NightActionSubmission | null,
  rng: RngFn = Math.random
): GameState {
  const map: Record<string, NightActionSubmission> = {};
  if (humanSubmission) {
    map[humanSubmission.actorId] = humanSubmission;
  }
  return resolveNightMulti(state, map, rng);
}

export function resolveNightMulti(
  state: GameState,
  humanSubmissionsByPlayerId: Record<string, NightActionSubmission>,
  rng: RngFn = Math.random
): GameState {
  // Idempotency guard
  if (state.phase !== 'NIGHT') return state;

  const isPro = state.ruleMode === 'pro';
  const actions: NightActionSubmission[] = [];

  for (const p of state.players) {
    if (!p.isAlive) continue;
    if (p.isHuman) {
      const sub = humanSubmissionsByPlayerId[p.id];
      if (sub && isValidNightAction(state, p, sub)) {
        actions.push({
          actorId: p.id,
          roleId: p.roleId as RoleId,
          targetId: sub.targetId,
          fraudSchemeId: sub.fraudSchemeId,
          mutationGuessRole: sub.mutationGuessRole,
        });
      }
    } else {
      actions.push(generateBotNightAction(p, state, rng));
    }
  }

  let workingPlayers: Player[] = state.players.map((p) => ({
    ...p,
    votesReceived: 0,
    isProtectedTonight: false,
  }));

  const findWorking = (id?: string | null) => workingPlayers.find((p) => p.id === id);

  // 1. Resolve Orang Dalam's Surat Mutasi Palsu FIRST!
  // If correct, the target leaves the game tonight and their night skill fails this same night.
  const orangDalam = workingPlayers.find((p) => p.roleId === 'orang_dalam' && p.isAlive);
  const orangDalamAction = actions.find((a) => a.roleId === 'orang_dalam');
  let nextOrangDalamTargetId = state.orangDalamTargetId ?? null;
  let nextOrangDalamMutationUsed = state.orangDalamMutationUsed;
  let mutationVictim: Player | null = null;
  let mutationFailed = false;

  if (orangDalam && orangDalamAction?.targetId && orangDalamAction.targetId !== orangDalam.id) {
    const marked = workingPlayers.find(
      (p) =>
        p.id === orangDalamAction.targetId &&
        p.isAlive &&
        roleOf(p).faction !== 'HITAM'
    );
    if (marked) {
      const wantsMutation =
        state.day >= 2 &&
        !state.orangDalamMutationUsed &&
        orangDalamAction.mutationGuessRole !== undefined &&
        orangDalamAction.mutationGuessRole in ROLES &&
        ROLES[orangDalamAction.mutationGuessRole].faction !== 'HITAM';

      if (wantsMutation) {
        nextOrangDalamMutationUsed = true;
        if (marked.roleId === orangDalamAction.mutationGuessRole) {
          mutationVictim = { ...marked, isAlive: false, firedOnDay: state.day };
          workingPlayers = workingPlayers.map((p) =>
            p.id === marked.id ? mutationVictim! : p
          );
          nextOrangDalamTargetId = null;
        } else {
          mutationFailed = true;
          nextOrangDalamTargetId = marked.id;
        }
      } else {
        nextOrangDalamTargetId = marked.id;
      }
    }
  }

  // Clear stale OD mark if previously marked target is no longer alive
  if (nextOrangDalamTargetId && !findWorking(nextOrangDalamTargetId)?.isAlive) {
    nextOrangDalamTargetId = null;
  }

  // 2. Syndicate Fraud Action (Bos alive = 250 Jt; Bos dead = 100 Jt emergency skim)
  const dalangPlayer = workingPlayers.find((p) => p.roleId === 'dalang_fraud');
  const dalangAlive = Boolean(dalangPlayer?.isAlive);
  const dalangAction = actions.find((a) => a.roleId === 'dalang_fraud' && a.fraudSchemeId);

  let isEmergencySkim = false;
  let scheme: FraudScheme = EMERGENCY_SKIM_SCHEME;
  if (dalangAlive) {
    if (isPro) {
      const schemeId: FraudSchemeId =
        dalangAction?.fraudSchemeId && FRAUD_SCHEMES[dalangAction.fraudSchemeId]
          ? dalangAction.fraudSchemeId
          : chooseSyndicateFallbackScheme(state, rng);
      scheme = FRAUD_SCHEMES[schemeId];
    } else {
      scheme = BASIC_THEFT_SCHEME;
    }
  } else {
    isEmergencySkim = true;
    scheme = EMERGENCY_SKIM_SCHEME;
  }

  // 3. Kasir protection (Tahan Pencairan) — fails if Kasir was eliminated by Surat Mutasi Palsu tonight!
  const kasirPlayer = workingPlayers.find((p) => p.roleId === 'kasir_utama' && p.isAlive);
  const kasirAction = kasirPlayer ? actions.find((a) => a.roleId === 'kasir_utama') : undefined;
  const protectedTargetId = kasirAction?.targetId ?? null;
  const dualControlHalved = Boolean(
    kasirPlayer && dalangAlive && dalangPlayer && protectedTargetId === dalangPlayer.id
  );

  // 4. Kepala Gudang (Bukti Serah Terima) — fails if Gudang was eliminated by Surat Mutasi Palsu tonight!
  const gudangPlayer = workingPlayers.find((p) => p.roleId === 'kepala_gudang' && p.isAlive);
  const gudangAction = gudangPlayer ? actions.find((a) => a.roleId === 'kepala_gudang') : undefined;
  let nextGudangProtectedId: string | null = null;
  if (gudangPlayer && gudangAction?.targetId && gudangAction.targetId !== gudangPlayer.id) {
    const protTarget = findWorking(gudangAction.targetId);
    if (protTarget && protTarget.isAlive) {
      nextGudangProtectedId = protTarget.id;
    }
  }

  // 5. Pemeriksa Pajak (Tunjuk Bos) — fails if Pemeriksa was eliminated by Surat Mutasi Palsu tonight!
  const taxIndepPlayer = workingPlayers.find(
    (p) => p.roleId === 'petugas_pajak_independen' && p.isAlive
  );
  const taxIndepAction = taxIndepPlayer
    ? actions.find((a) => a.roleId === 'petugas_pajak_independen')
    : undefined;
  const updatedTaxGuess = taxIndepAction?.targetId ?? state.independentTaxGuessId;

  // 6. Cash deduction (halved if Kasir locked Bos Koruptor!)
  const actualLoss = dualControlHalved ? Math.round(scheme.cashLoss / 2) : scheme.cashLoss;
  const newCash = Math.max(0, state.cash - actualLoss);

  const updatedPlayers = workingPlayers.map((p) => ({
    ...p,
    isProtectedTonight: p.id === protectedTargetId,
  }));

  const findPlayer = (id?: string | null) => updatedPlayers.find((p) => p.id === id);

  let simpleSummary = `Kas berkurang Rp ${actualLoss} Jt semalam.`;
  if (dualControlHalved) {
    simpleSummary = `Kasir menahan setengah uang curian (-Rp ${actualLoss} Jt)!`;
  } else if (isEmergencySkim) {
    simpleSummary = `Sisa koruptor cuma ambil Rp ${actualLoss} Jt semalam.`;
  }

  const memo: MorningMemo = {
    day: state.day,
    scheme,
    actualLoss,
    dualControlHalved,
    isEmergencySkim,
    divisionChain: scheme.divisionChain,
    simpleSummary,
  };

  // 7. Generate Private Reports & update Bot Suspicion (only for still-alive actors!)
  const newReports: PrivateReport[] = [];
  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
  }

  for (const act of actions) {
    const actor = findPlayer(act.actorId);
    if (!actor || !actor.isAlive) continue;
    const target = findPlayer(act.targetId);
    const tName = target ? cleanName(target.name) : '';
    const tLabel = target ? `#${target.seat} ${tName}` : '';

    let report: PrivateReport | null = null;

    if (act.roleId === 'auditor_internal' && target) {
      const tRole = roleOf(target);
      const isGuilty = tRole.faction === 'HITAM';
      const inChain = tRole.divisionTag ? scheme.divisionChain.includes(tRole.divisionTag) : false;
      const chainSuffix = isPro
        ? inChain
          ? ' • Masuk Rantai 3 Divisi'
          : ' • Di luar Rantai 3 Divisi'
        : '';

      const rawBody = isGuilty
        ? `${tLabel}: KORUPTOR !${chainSuffix}`
        : `${tLabel}: BERSIH ✓${chainSuffix}`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Audit Transaksi',
        body: rawBody,
        isSuspiciousResult: isGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'staff_pajak' && target) {
      const isGuilty = roleOf(target).faction === 'HITAM';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Cek Faktur Pajak',
        body: isGuilty ? `${tLabel}: KORUPTOR !` : `${tLabel}: BERSIH ✓`,
        isSuspiciousResult: isGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'kepala_gudang') {
      const protectedP = findPlayer(nextGudangProtectedId);
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Bukti Serah Terima',
        body: protectedP
          ? `#${protectedP.seat} ${cleanName(protectedP.name)} dilindungi hari ini dari seretan Orang Dalam.`
          : 'Tidak ada pegawai yang dilindungi malam ini.',
        targetId: protectedP?.id,
        targetName: protectedP?.name,
      };
    } else if (act.roleId === 'hrd_kepatuhan') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'HRD',
        body: state.hrdSkorsingUsed
          ? 'Skorsing sudah terpakai. Ikuti diskusi dan voting siang ini.'
          : 'Tidak ada aksi malam. Skorsing bisa dipakai sekali di siang hari.',
      };
    } else if (act.roleId === 'karyawan') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Karyawan',
        body: 'Tidak ada aksi malam. Ikuti diskusi siang dan bantu cari koruptor.',
      };
    } else if (act.roleId === 'kasir_utama') {
      const isSelfGuard = target?.id === actor.id;
      const guardStatus = dualControlHalved
        ? `${tLabel}: BOS KORUPTOR! Otorisasi transaksinya dikunci & separuh pencairan kas ditahan!`
        : `${isSelfGuard ? 'Kamu mengunci transaksimu sendiri' : `${tLabel}: bukan Bos Koruptor`}, tidak ada pencairan yang tertahan malam ini.`;
      // Only the active Bos can be blocked, so never let the report imply the target is clean.
      const skimNote = isEmergencySkim
        ? ` Bos sudah keluar, sisa koruptor tetap mengambil Rp ${actualLoss} Jt dan tidak bisa ditahan.`
        : '';
      const proBankNote = isPro ? ` • Info rekening: ${scheme.bankAccountDetail} (-Rp ${actualLoss} Jt)` : '';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Tahan Pencairan',
        body: `${guardStatus}${skimNote}${proBankNote}`,
        isDualControl: true,
        isSuspiciousResult: dualControlHalved,
        targetId: target?.id,
        targetName: target?.name,
      };

      if (!actor.isHuman && target && nextSuspicion[actor.id] && dualControlHalved) {
        nextSuspicion[actor.id][target.id] = (nextSuspicion[actor.id][target.id] ?? 0) + 5.0;
      }
    } else if (act.roleId === 'dalang_fraud') {
      const halvingNote = dualControlHalved ? ' (ditahan 50% oleh Kasir)' : '';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Bobol Kas',
        body: `Kas dibobol -Rp ${actualLoss} Jt${halvingNote}`,
      };
    } else if (act.roleId === 'orang_dalam') {
      if (mutationVictim) {
        report = {
          day: state.day,
          recipientId: actor.id,
          title: 'Surat Mutasi Palsu',
          body: `BERHASIL! #${mutationVictim.seat} ${cleanName(mutationVictim.name)} (${roleOf(mutationVictim).name}) langsung keluar dari kantor semalam.`,
          isSuspiciousResult: true,
          targetId: mutationVictim.id,
          targetName: mutationVictim.name,
        };
      } else if (mutationFailed) {
        const marked = findPlayer(nextOrangDalamTargetId);
        report = {
          day: state.day,
          recipientId: actor.id,
          title: 'Surat Mutasi Palsu',
          body: `GAGAL — jabatan salah, surat hangus. Tumbal tetap ${marked ? `#${marked.seat} ${cleanName(marked.name)}` : 'belum ada'}.`,
          targetId: marked?.id,
          targetName: marked?.name,
        };
      } else {
        const marked = findPlayer(nextOrangDalamTargetId);
        report = {
          day: state.day,
          recipientId: actor.id,
          title: 'Tandai Target',
          body: marked
            ? `Tumbal: #${marked.seat} ${cleanName(marked.name)}. Jika kamu dipecat, dia ikut terseret.`
            : 'Belum ada target yang ditandai.',
          targetId: marked?.id,
          targetName: marked?.name,
        };
      }
    } else if (act.roleId === 'konsultan_eksternal') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Konsultan Licik',
        body: 'Pancing pemain lain memecat kamu lewat voting siang ini.',
      };
    } else if (act.roleId === 'petugas_pajak_independen') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Pemeriksa Pajak',
        body: target ? `Ditunjuk sebagai Bos Koruptor: ${tLabel}.` : 'Belum ada yang ditunjuk.',
        targetId: target?.id,
        targetName: target?.name,
      };
    }

    if (report) {
      newReports.push(report);
      if (
        !actor.isHuman &&
        !report.isDualControl &&
        target &&
        nextSuspicion[actor.id] &&
        (act.roleId === 'auditor_internal' || act.roleId === 'staff_pajak')
      ) {
        nextSuspicion[actor.id][target.id] =
          (nextSuspicion[actor.id][target.id] ?? 0) + (report.isSuspiciousResult ? 3.5 : -2.2);
      }
    }
  }

  const newStream: StreamItem[] = [...state.stream];
  newStream.push({
    id: `memo-day-${state.day}`,
    day: state.day,
    phase: 'MORNING',
    kind: 'MEMO',
    title: isPro ? `MEMO AUDIT PAGI — HARI ${state.day}` : `KABAR PAGI — HARI ${state.day}`,
    body: isPro ? scheme.headline : simpleSummary,
    memo,
    isUrgent: true,
    timestamp: nowTime(),
  });

  const newLog: MatchLogEntry[] = [
    ...state.matchLog,
    {
      day: state.day,
      phase: 'MALAM',
      text: `${isPro ? scheme.name : 'Bobol Kas'} (-Rp ${actualLoss} Jt${
        dualControlHalved ? ', ditahan 50% oleh Kasir' : ''
      }). Sisa Kas: Rp ${newCash} Jt.`,
    },
  ];

  // Public announcement if Surat Mutasi Palsu succeeded (role revealed, not a wrong fire, OD identity hidden!)
  if (mutationVictim) {
    const mvRole = roleOf(mutationVictim);
    const mutMsg = `#${mutationVictim.seat} ${cleanName(mutationVictim.name)} (${mvRole.name}) mendadak keluar dari kantor karena Surat Mutasi Palsu semalam. Tidak dihitung salah pecat.`;
    newStream.push({
      id: `mutation-day-${state.day}`,
      day: state.day,
      phase: 'MORNING',
      kind: 'SYSTEM',
      title: `SURAT MUTASI PALSU — HARI ${state.day}`,
      body: mutMsg,
      isUrgent: true,
      timestamp: nowTime(),
    });
    newLog.push({
      day: state.day,
      phase: 'MALAM',
      text: `Surat Mutasi Palsu berhasil menyingkirkan #${mutationVictim.seat} ${cleanName(mutationVictim.name)} (${mvRole.name}).`,
    });
  }

  for (const hp of updatedPlayers.filter((p) => p.isHuman && p.isAlive)) {
    const rep = newReports.find((r) => r.recipientId === hp.id);
    if (rep) {
      newStream.push({
        id: `report-${hp.id}-day-${state.day}`,
        day: state.day,
        phase: 'MORNING',
        kind: 'PRIVATE_REPORT',
        recipientId: hp.id,
        title: rep.title,
        body: rep.body,
        isPrivate: true,
        isUrgent: rep.isSuspiciousResult,
        timestamp: nowTime(),
      });
    }
  }

  const nextState: GameState = {
    ...state,
    phase: 'MORNING',
    phaseRemainingSec: null,
    phaseTotalSec: null,
    readyToVoteIds: [],
    suspendedPlayerId: null,
    gudangProtectedId: nextGudangProtectedId,
    orangDalamMutationUsed: nextOrangDalamMutationUsed,
    cash: newCash,
    players: updatedPlayers,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
    currentMemo: memo,
    privateReports: [...state.privateReports, ...newReports],
    stream: newStream,
    matchLog: newLog,
    independentTaxGuessId: updatedTaxGuess,
    orangDalamTargetId: nextOrangDalamTargetId,
    nightActionsHistory: {
      ...state.nightActionsHistory,
      [state.day]: actions,
    },
    botSuspicion: nextSuspicion,
  };

  // Check win condition after night (cash <= 0, parity after night removal, etc.)
  // Do NOT pass mutationVictim as justEliminated so Konsultan Licik never wins from Surat Mutasi Palsu.
  const immediateWinner = checkWinCondition(nextState);
  if (immediateWinner) {
    return {
      ...nextState,
      phase: 'GAME_OVER',
      winner: immediateWinner,
      matchLog: [
        ...nextState.matchLog,
        { day: state.day, phase: 'SELESAI', text: `${immediateWinner.title} — ${immediateWinner.reason}` },
      ],
    };
  }

  return nextState;
}

/**
 * HRD 1x per game daytime skill: Skorsing.
 * Target cannot vote today. Target is public; HRD's identity is NEVER revealed.
 */
export function applyHrdSkorsing(
  state: GameState,
  targetId: string,
  actorId?: string
): GameState {
  const effectiveActorId = actorId ?? state.humanPlayerId;
  const actor = state.players.find((p) => p.id === effectiveActorId);
  const target = state.players.find((p) => p.id === targetId && p.isAlive);
  if (!actor || !actor.isAlive || actor.roleId !== 'hrd_kepatuhan') return state;
  if (state.hrdSkorsingUsed || !target || target.id === actor.id || state.phase !== 'DAY') return state;

  const tLabel = `#${target.seat} ${cleanName(target.name)}`;
  const publicText = `${tLabel} diskors hari ini dan tidak bisa ikut voting.`;

  return {
    ...state,
    hrdSkorsingUsed: true,
    suspendedPlayerId: target.id,
    readyToVoteIds: state.readyToVoteIds.filter((id) => id !== target.id),
    stream: [
      ...state.stream,
      {
        id: `skorsing-${state.day}-${target.id}`,
        day: state.day,
        phase: 'DAY',
        kind: 'SKORSING_NOTICE',
        title: 'SKORSING HRD',
        body: publicText,
        isUrgent: true,
        timestamp: nowTime(),
      },
    ],
    matchLog: [
      ...state.matchLog,
      {
        day: state.day,
        phase: 'SIANG',
        text: `HRD menskors ${tLabel} (tidak bisa ikut voting hari ini).`,
      },
    ],
  };
}

export function resolveVote(
  state: GameState,
  humanVote: string | 'ABSTAIN',
  humanAccusedHint?: string | null,
  rng: RngFn = Math.random
): GameState {
  return resolveVoteMulti(
    state,
    { [state.humanPlayerId]: humanVote },
    humanAccusedHint,
    rng
  );
}

export function resolveVoteMulti(
  state: GameState,
  humanVotesByPlayerId: Record<string, string | 'ABSTAIN'>,
  humanAccusedHint?: string | null,
  rng: RngFn = Math.random
): GameState {
  // Idempotency guard
  if (state.phase !== 'VOTE') return state;
  if (state.lastVoteTally && state.lastVoteTally.day === state.day) return state;

  const isPro = state.ruleMode === 'pro';
  const votesByVoter: Record<string, string | 'ABSTAIN'> = {};
  const counts: Record<string, number> = {};
  let abstainCount = 0;
  let eligibleCount = 0;

  for (const p of state.players) {
    if (!p.isAlive) continue;
    // Suspended voter is excluded from voting, abstain, quorum, and majority
    if (state.suspendedPlayerId === p.id) continue;

    eligibleCount += 1;
    let vote: string | 'ABSTAIN';
    if (p.isHuman) {
      const rawVote = humanVotesByPlayerId[p.id] ?? 'ABSTAIN';
      vote = isValidVote(state, p, rawVote) ? rawVote : 'ABSTAIN';
    } else {
      const botVote = chooseBotVote(p, state, humanAccusedHint, rng);
      vote = isValidVote(state, p, botVote) ? botVote : 'ABSTAIN';
    }

    votesByVoter[p.id] = vote;
    if (vote === 'ABSTAIN') {
      abstainCount += 1;
    } else {
      counts[vote] = (counts[vote] ?? 0) + 1;
    }
  }

  let maxVotes = 0;
  let topIds: string[] = [];
  for (const [targetId, count] of Object.entries(counts)) {
    if (count > maxVotes) {
      maxVotes = count;
      topIds = [targetId];
    } else if (count === maxVotes) {
      topIds.push(targetId);
    }
  }

  // Quorum fails ONLY if zero eligible voters / zero votes OR strictly > 50% of eligible voters chose ABSTAIN
  const isQuorumFailed =
    eligibleCount === 0 || maxVotes === 0 || abstainCount > eligibleCount / 2;
  const isTie = !isQuorumFailed && topIds.length > 1;
  const isBelowMinVotes = !isQuorumFailed && !isTie && maxVotes < MIN_VOTES_TO_FIRE;
  const eliminatedPlayerId = isQuorumFailed || isTie || isBelowMinVotes ? null : topIds[0];

  let eliminatedPlayer: Player | null = null;
  let opinionDropped = false;
  let newOpinion: AuditOpinion = state.opinion;
  let newWrongFires = state.wrongFires;

  let updatedPlayers = state.players.map((p) => {
    const votesReceived = counts[p.id] ?? 0;
    if (p.id === eliminatedPlayerId) {
      eliminatedPlayer = {
        ...p,
        isAlive: false,
        firedOnDay: state.day,
        votesReceived,
      };
      return eliminatedPlayer;
    }
    return { ...p, votesReceived };
  });

  // Orang Dalam drags their marked target out when voted out (unless protected by Bukti Serah Terima).
  let draggedVictim: Player | null = null;
  let savedByBukti: Player | null = null;
  if (eliminatedPlayer && (eliminatedPlayer as Player).roleId === 'orang_dalam') {
    const markedId = state.orangDalamTargetId;
    const marked = updatedPlayers.find(
      (p) =>
        p.id === markedId &&
        p.isAlive &&
        p.id !== (eliminatedPlayer as Player).id &&
        roleOf(p).faction !== 'HITAM'
    );
    if (marked) {
      if (state.gudangProtectedId === marked.id) {
        savedByBukti = marked;
      } else {
        draggedVictim = { ...marked, isAlive: false, firedOnDay: state.day };
        updatedPlayers = updatedPlayers.map((p) => (p.id === marked.id ? draggedVictim! : p));
      }
    }
  }

  // Wrong fire counter & Audit Opinion ONLY drop when an innocent (non-Corruptor, non-Konsultan) player is fired!
  if (eliminatedPlayer) {
    const firedRole = roleOf(eliminatedPlayer as Player);
    if (firedRole.faction !== 'HITAM' && firedRole.id !== 'konsultan_eksternal') {
      opinionDropped = true;
      newOpinion = degradeOpinion(state.opinion);
      newWrongFires = state.wrongFires + 1;
    }
  }

  const tally: VoteTally = {
    day: state.day,
    votesByVoter,
    counts,
    abstainCount,
    eliminatedPlayerId,
    isTie,
    isQuorumFailed,
    isBelowMinVotes,
    opinionDropped,
    newOpinion,
    wrongFiresAfterVote: newWrongFires,
  };

  let resultBody = '';
  if (eliminatedPlayer) {
    const ep = eliminatedPlayer as Player;
    const epRole = roleOf(ep);
    const factionLabel =
      epRole.faction === 'HITAM'
        ? 'Koruptor (tepat sasaran!)'
        : epRole.faction === 'PUTIH'
        ? 'Pegawai Jujur (salah pecat!)'
        : 'Solo Netral';
    const penaltySuffix = isPro
      ? opinionDropped
        ? ` Opini Audit turun ke ${newOpinion}!`
        : ` Opini Audit tetap ${newOpinion}.`
      : opinionDropped
      ? ` Salah pecat: ${newWrongFires}/${state.maxWrongFires}.`
      : '';
    resultBody = `#${ep.seat} ${cleanName(ep.name)} resmi DIPECAT (${counts[ep.id]} suara). Peran: ${epRole.name} — ${factionLabel}.${penaltySuffix}`;
    if (draggedVictim) {
      const dv = draggedVictim as Player;
      resultBody += ` Sebelum keluar, dia menyeret #${dv.seat} ${cleanName(dv.name)} (${roleOf(dv).name}) ikut dipecat.`;
    } else if (savedByBukti) {
      const sb = savedByBukti as Player;
      resultBody += ` Dia mencoba menyeret #${sb.seat} ${cleanName(sb.name)}, namun pegawai itu selamat berkat Bukti Serah Terima.`;
    }
  } else if (isQuorumFailed) {
    resultBody = `Mayoritas pilih lewati (${abstainCount}/${eligibleCount}). Tidak ada yang dipecat.`;
  } else if (isBelowMinVotes) {
    resultBody = `Suara terbanyak cuma ${maxVotes}, belum cukup untuk memecat (minimal ${MIN_VOTES_TO_FIRE}). Tidak ada yang dipecat.`;
  } else {
    resultBody = 'Voting seri. Tidak ada yang dipecat.';
  }

  const voteStreamItem: StreamItem = {
    id: `vote-result-day-${state.day}`,
    day: state.day,
    phase: 'VOTE',
    kind: 'VOTE_RESULT',
    title: `HASIL VOTING — HARI ${state.day}`,
    body: resultBody,
    isUrgent: opinionDropped,
    timestamp: nowTime(),
  };

  const voteLogEntry: MatchLogEntry = {
    day: state.day,
    phase: 'VOTING',
    text: resultBody,
  };

  const postVoteState: GameState = {
    ...state,
    phase: 'VOTE',
    phaseRemainingSec: null,
    phaseTotalSec: null,
    readyToVoteIds: [],
    suspendedPlayerId: null,
    gudangProtectedId: null,
    opinion: newOpinion,
    wrongFires: newWrongFires,
    players: updatedPlayers,
    selectedTargetId: null,
    lastVoteTally: tally,
    stream: [...state.stream, voteStreamItem],
    matchLog: [...state.matchLog, voteLogEntry],
  };

  const winner = checkWinCondition(postVoteState, eliminatedPlayer);
  if (winner) {
    return {
      ...postVoteState,
      phase: 'GAME_OVER',
      winner,
      matchLog: [
        ...postVoteState.matchLog,
        { day: state.day, phase: 'SELESAI', text: `${winner.title} — ${winner.reason}` },
      ],
    };
  }

  const nextDay = state.day + 1;
  return {
    ...postVoteState,
    phase: 'NIGHT',
    day: nextDay,
    phaseRemainingSec: state.isMultiplayer ? 45 : null,
    phaseTotalSec: state.isMultiplayer ? 45 : null,
    phaseTimerSeq: (state.phaseTimerSeq ?? 0) + 1,
    stream: [
      ...postVoteState.stream,
      {
        id: `sys-night-${nextDay}`,
        day: nextDay,
        phase: 'NIGHT',
        kind: 'SYSTEM',
        title: `MALAM HARI KE-${nextDay}`,
        body: 'Pilih target malam ini.',
        timestamp: nowTime(),
      },
    ],
  };
}
