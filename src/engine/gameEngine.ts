import { BOT_PROFILES } from '../data/botNames';
import { EMERGENCY_SKIM_SCHEME, FRAUD_SCHEMES } from '../data/fraudSchemes';
import { getActiveRoleIds, getRoleSummary, ROLES } from '../data/roles';
import {
  AuditOpinion,
  FraudScheme,
  FraudSchemeId,
  GameState,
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

  // H6: Orang Dalam cannot mark any Koruptor teammate
  if (
    actor.roleId === 'orang_dalam' &&
    target.roleId !== 'hidden' &&
    ROLES[target.roleId].faction === 'HITAM'
  ) {
    return false;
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
  if (vote === 'ABSTAIN') return true;
  if (vote === voter.id) return false;
  const target = state.players.find((p) => p.id === vote && p.isAlive);
  return Boolean(target);
}

export interface InitMatchOptions {
  humanName?: string;
  humanRoleId: RoleId;
  ruleMode?: RuleMode;
  expansionEnabled?: boolean;
  playerCount?: number;
  rng?: RngFn;
}

export interface MultiplayerParticipantInput {
  id: string;
  name: string;
}

export interface InitMultiplayerMatchOptions {
  roomCode: string;
  participants: MultiplayerParticipantInput[];
  localPeerId: string;
  ruleMode?: RuleMode;
  expansionEnabled?: boolean;
  playerCount?: number;
  rng?: RngFn;
}

export function initMatch(options: InitMatchOptions): GameState {
  const rng = options.rng ?? Math.random;
  const ruleMode: RuleMode = options.ruleMode ?? 'basic';
  const expansionEnabled = Boolean(options.expansionEnabled);
  const playerCount = expansionEnabled
    ? Math.max(8, Math.min(10, options.playerCount ?? 10))
    : 7;

  const activeRoles = getActiveRoleIds(expansionEnabled, playerCount);
  const remainingRoles = shuffle(
    activeRoles.filter((r) => r !== options.humanRoleId),
    rng
  );

  const botProfiles = shuffle(BOT_PROFILES, rng).slice(0, playerCount - 1);
  const humanName = (options.humanName ?? 'Anda').trim() || 'Anda';

  const humanPlayer: Player = {
    id: 'p-human',
    seat: 1,
    name: humanName,
    initials: getInitials(humanName),
    avatarColor: '#d97706',
    roleId: options.humanRoleId,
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
    expansionEnabled,
    playerCount,
    isMultiplayer: false,
  });
}

export function initMultiplayerMatch(options: InitMultiplayerMatchOptions): GameState {
  const rng = options.rng ?? Math.random;
  const ruleMode: RuleMode = options.ruleMode ?? 'basic';
  const humans = options.participants.slice(0, 10);
  const expansionEnabled = Boolean(options.expansionEnabled) || humans.length > 7;
  const targetCount = expansionEnabled
    ? Math.max(8, Math.min(10, Math.max(options.playerCount ?? 10, humans.length)))
    : 7;

  const activeRoles = shuffle(getActiveRoleIds(expansionEnabled, targetCount), rng);
  const botCount = Math.max(0, targetCount - humans.length);
  const botProfiles = shuffle(BOT_PROFILES, rng).slice(0, botCount);

  const humanPlayers: Player[] = humans.map((h, idx) => ({
    id: `p-mp-${idx + 1}`,
    seat: idx + 1,
    name: h.name.trim() || `Pemain ${idx + 1}`,
    initials: getInitials(h.name || `P${idx + 1}`),
    avatarColor: HUMAN_AVATAR_COLORS[idx % HUMAN_AVATAR_COLORS.length],
    roleId: activeRoles[idx],
    isHuman: true,
    peerId: h.id,
    isAlive: true,
    firedOnDay: null,
    votesReceived: 0,
  }));

  const botPlayers: Player[] = botProfiles.map((profile, idx) => ({
    id: `p-bot-${idx + 1}`,
    seat: humans.length + idx + 1,
    name: `${profile.name} (Bot)`,
    initials: profile.initials,
    avatarColor: profile.avatarColor,
    roleId: activeRoles[humans.length + idx],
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
    expansionEnabled,
    playerCount: targetCount,
    isMultiplayer: true,
    roomCode: options.roomCode,
  });
}

function buildInitialState(args: {
  players: Player[];
  humanPlayerId: string;
  ruleMode: RuleMode;
  expansionEnabled: boolean;
  playerCount: number;
  isMultiplayer: boolean;
  roomCode?: string;
}): GameState {
  const { players, humanPlayerId, ruleMode, expansionEnabled, playerCount, isMultiplayer, roomCode } = args;
  const hasFramerInMatch = players.some((p) => p.roleId === 'pemalsu_ttd');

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
          ? `Mode Dasar • Kas Rp 1.000 Jt • Batas Salah Pecat 3x • ${playerCount} pemain.`
          : `Mode Pro • Kas Rp 1.000 Jt • Opini WTP • ${playerCount} pemain.`,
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
      body: `${roleDef.abilityName} — ${getRoleSummary(roleDef.id, hasFramerInMatch)}`,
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
      }, ${playerCount} pemain).`,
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
    expansionEnabled,
    playerCount,
    players,
    humanPlayerId,
    isMultiplayer,
    roomCode,
    hrdSidakUsed: false,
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
  // H7: Konsultan Licik wins ONLY when voted out directly (justEliminated), NOT when dragged by Orang Dalam.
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
  // H5: Living neutrals count as non-koruptor for parity!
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
          : 'KORUPTOR MENANG — SALAH PECAT 3x!',
      reason:
        state.ruleMode === 'pro'
          ? 'Opini audit jatuh ke TMP karena 3 kali salah memecat pegawai jujur.'
          : 'Kantor kacau karena 3 kali salah memecat pegawai jujur.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (aliveBlack.length >= aliveNonBlack.length) {
    baseWinner = {
      faction: 'HITAM',
      title: 'KORUPTOR MENANG — KANTOR DIKUASAI!',
      reason: 'Jumlah koruptor sudah menyamai sisa pemain lain.',
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (state.phase === 'VOTE' && state.day >= state.maxDays) {
    baseWinner = {
      faction: 'PUTIH',
      title: 'PEGAWAI JUJUR MENANG!',
      reason:
        state.ruleMode === 'pro'
          ? `Kantor bertahan sampai hari ke-${state.maxDays} dengan sisa kas Rp ${state.cash} Jt (Opini ${state.opinion}).`
          : `Kantor bertahan sampai hari ke-${state.maxDays} dengan sisa kas Rp ${state.cash} Jt.`,
      winnerPlayerIds: state.players
        .filter((p) => roleOf(p).faction === 'PUTIH')
        .map((p) => p.id),
    };
  }

  if (!baseWinner) return null;

  // H4: Pemeriksa Pajak must be ALIVE to win solo!
  const independentTax = state.players.find(
    (p) => p.roleId === 'petugas_pajak_independen' && p.isAlive
  );
  const dalang = state.players.find((p) => p.roleId === 'dalang_fraud');
  if (independentTax && dalang && state.independentTaxGuessId === dalang.id) {
    return {
      faction: 'SOLO_PAJAK',
      title: 'PEMERIKSA PAJAK MENANG SOLO!',
      reason: `${cleanName(independentTax.name)} tepat menunjuk ${cleanName(dalang.name)} sebagai Bos Koruptor dan masih bertahan!`,
      winnerPlayerIds: [independentTax.id],
    };
  }

  return baseWinner;
}

export function resolveNight(
  state: GameState,
  humanSubmission: NightActionSubmission | null,
  rng: RngFn = Math.random
): GameState {
  const submissions: Record<string, NightActionSubmission> = {};
  if (humanSubmission) {
    submissions[humanSubmission.actorId] = humanSubmission;
  }
  return resolveNightMulti(state, submissions, rng);
}

export function resolveNightMulti(
  state: GameState,
  humanSubmissionsByPlayerId: Record<string, NightActionSubmission>,
  rng: RngFn = Math.random
): GameState {
  // Idempotency guard
  if (state.phase !== 'NIGHT') return state;
  if (state.nightActionsHistory[state.day]) return state;

  const isPro = state.ruleMode === 'pro';
  const actions: NightActionSubmission[] = [];

  for (const player of state.players) {
    if (!player.isAlive) continue;
    if (player.isHuman) {
      const rawSub = humanSubmissionsByPlayerId[player.id];
      if (!rawSub) {
        // C4: Missing human night actions are skipped (no bot fallback!)
        continue;
      }
      const normalized: NightActionSubmission = {
        actorId: player.id,
        roleId: player.roleId as RoleId,
        targetId: rawSub.targetId,
        fraudSchemeId: rawSub.fraudSchemeId,
      };
      // C3 + H6: Engine rejects illegal targets
      if (isValidNightAction(state, player, normalized)) {
        actions.push(normalized);
      }
    } else {
      const botAct = generateBotNightAction(player, state, rng);
      if (isValidNightAction(state, player, botAct)) {
        actions.push(botAct);
      }
    }
  }

  // 1. Check if Bos Koruptor is alive; if fired, remaining corruptors only take Rp 100 Jt
  const dalangPlayer = state.players.find((p) => p.roleId === 'dalang_fraud');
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

  // 2. Kasir protection (Tahan Pencairan)
  const kasirAction = actions.find((a) => a.roleId === 'kasir_utama');
  const protectedTargetId = kasirAction?.targetId ?? null;
  const dualControlHalved = Boolean(
    dalangAlive && dalangPlayer && protectedTargetId === dalangPlayer.id
  );

  // 3. Tukang Fitnah (Fitnah) — M3: only active if Tukang Fitnah is ALIVE tonight
  const framerAliveTonight = state.players.some((p) => p.roleId === 'pemalsu_ttd' && p.isAlive);
  const pemalsuAction = framerAliveTonight
    ? actions.find((a) => a.roleId === 'pemalsu_ttd')
    : undefined;
  const rawFramedTargetId = pemalsuAction?.targetId ?? null;
  const framingBlocked = Boolean(rawFramedTargetId && rawFramedTargetId === protectedTargetId);
  const effectiveFramedTargetId = framingBlocked ? null : rawFramedTargetId;

  // 4. Pemeriksa Pajak (Tunjuk Bos)
  const taxIndepAction = actions.find((a) => a.roleId === 'petugas_pajak_independen');
  const updatedTaxGuess = taxIndepAction?.targetId ?? state.independentTaxGuessId;

  // 5. Orang Dalam marks 1 alive non-Koruptor player (H6). Target persists until re-picked or dies.
  const orangDalam = state.players.find((p) => p.roleId === 'orang_dalam' && p.isAlive);
  const orangDalamAction = actions.find((a) => a.roleId === 'orang_dalam');
  let nextOrangDalamTargetId = state.orangDalamTargetId ?? null;
  if (orangDalam && orangDalamAction?.targetId && orangDalamAction.targetId !== orangDalam.id) {
    const marked = state.players.find(
      (p) =>
        p.id === orangDalamAction.targetId &&
        p.isAlive &&
        roleOf(p).faction !== 'HITAM'
    );
    if (marked) nextOrangDalamTargetId = marked.id;
  }

  // 6. Cash deduction (halved if Kasir locked Bos Koruptor!)
  const actualLoss = dualControlHalved ? Math.round(scheme.cashLoss / 2) : scheme.cashLoss;
  const newCash = Math.max(0, state.cash - actualLoss);

  const updatedPlayers = state.players.map((p) => ({
    ...p,
    votesReceived: 0,
    isProtectedTonight: p.id === protectedTargetId,
    isFramedTonight: p.id === effectiveFramedTargetId,
  }));

  const findPlayer = (id?: string | null) => updatedPlayers.find((p) => p.id === id);
  const framedVictim = findPlayer(effectiveFramedTargetId);

  const cutoffNotes: string[] = [];
  if (dualControlHalved) {
    cutoffNotes.push('Kasir berhasil menahan setengah uang yang mau digelapkan semalam!');
  }
  if (framingBlocked) {
    cutoffNotes.push('Kasir berhasil menggagalkan fitnah semalam!');
  }

  let simpleSummary = `Kas berkurang Rp ${actualLoss} Jt semalam.`;
  if (dualControlHalved) {
    simpleSummary = `Kasir menahan setengah uang curian (-Rp ${actualLoss} Jt)!`;
  } else if (isEmergencySkim) {
    simpleSummary = `Sisa koruptor cuma ambil Rp ${actualLoss} Jt semalam.`;
  }
  if (framingBlocked) {
    simpleSummary += ' Fitnah semalam gagal!';
  }

  const memo: MorningMemo = {
    day: state.day,
    scheme,
    actualLoss,
    wasBlockedByCutoff: framingBlocked,
    dualControlHalved,
    isEmergencySkim,
    framedLeadPlayerId: framedVictim?.id ?? null,
    framedLeadPlayerName: framedVictim?.name ?? null,
    framedLeadPlayerSeat: framedVictim?.seat ?? null,
    cutoffSavedNote: cutoffNotes.length > 0 ? cutoffNotes.join(' ') : undefined,
    divisionChain: scheme.divisionChain,
    simpleSummary,
  };

  // 7. Generate Private Reports & update Bot Suspicion
  const newReports: PrivateReport[] = [];
  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
  }

  if (framedVictim) {
    for (const bot of updatedPlayers.filter((p) => !p.isHuman && p.isAlive)) {
      if (roleOf(bot).faction === 'PUTIH' && bot.id !== framedVictim.id && nextSuspicion[bot.id]) {
        nextSuspicion[bot.id][framedVictim.id] =
          (nextSuspicion[bot.id][framedVictim.id] ?? 0) + 1.3;
      }
    }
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
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const inChain = tRole.divisionTag ? scheme.divisionChain.includes(tRole.divisionTag) : false;
      const chainSuffix = isPro
        ? inChain
          ? ' • Masuk Rantai 3 Divisi'
          : ' • Di luar Rantai 3 Divisi'
        : '';

      const rawBody = appearsGuilty
        ? framerAliveTonight
          ? `${tLabel}: MENCURIGAKAN ! (koruptor / kena fitnah)${chainSuffix}`
          : `${tLabel}: KORUPTOR !${chainSuffix}`
        : `${tLabel}: BERSIH ✓${chainSuffix}`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Audit Transaksi',
        body: rawBody,
        isSuspiciousResult: appearsGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'staff_pajak' && target) {
      const tRole = roleOf(target);
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const rawBody = appearsGuilty
        ? framerAliveTonight
          ? `${tLabel}: MENCURIGAKAN ! (koruptor / kena fitnah)`
          : `${tLabel}: KORUPTOR !`
        : `${tLabel}: BERSIH ✓`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Cek Faktur Pajak',
        body: rawBody,
        isSuspiciousResult: appearsGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'kepala_gudang' && target) {
      const tRole = roleOf(target);
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const rawBody = appearsGuilty
        ? framerAliveTonight
          ? `${tLabel}: MENCURIGAKAN ! (koruptor / kena fitnah)`
          : `${tLabel}: KORUPTOR !`
        : `${tLabel}: SURAT JALAN COCOK ✓`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Cek Surat Jalan',
        body: rawBody,
        isSuspiciousResult: appearsGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'hrd_kepatuhan' && target) {
      const tRole = roleOf(target);
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const rawBody = appearsGuilty
        ? framerAliveTonight
          ? `${tLabel}: AKTIF MALAM ! (koruptor / kena fitnah)`
          : `${tLabel}: AKTIF MALAM (KORUPTOR) !`
        : `${tLabel}: OFFLINE (AMAN) ✓`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Cek Absen',
        body: rawBody,
        isSuspiciousResult: appearsGuilty,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'kasir_utama') {
      const isSelfGuard = target?.id === actor.id;
      let guardStatus = `${isSelfGuard ? 'Otorisasi transaksimu sendiri' : `Otorisasi transaksi ${tLabel || 'kas kantor'}`} dikunci: aman ✓`;
      if (dualControlHalved) {
        guardStatus = `${tLabel}: BOS KORUPTOR! Otorisasi transaksinya dikunci & separuh pencairan kas ditahan!`;
      } else if (framingBlocked) {
        guardStatus = isSelfGuard
          ? 'Otorisasi transaksimu sendiri dikunci ✓ Fitnah ke dirimu gagal!'
          : `Otorisasi transaksi ${tLabel} dikunci ✓ Fitnah ke dia gagal!`;
      }
      const proBankNote = isPro ? ` • Info rekening: ${scheme.bankAccountDetail} (-Rp ${actualLoss} Jt)` : '';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Tahan Pencairan',
        body: `${guardStatus}${proBankNote}`,
        isDualControl: true,
        isSuspiciousResult: dualControlHalved,
        targetId: target?.id,
        targetName: target?.name,
      };

      if (!actor.isHuman && target && nextSuspicion[actor.id]) {
        if (dualControlHalved) {
          nextSuspicion[actor.id][target.id] = (nextSuspicion[actor.id][target.id] ?? 0) + 5.0;
        } else if (framingBlocked) {
          nextSuspicion[actor.id][target.id] = (nextSuspicion[actor.id][target.id] ?? 0) - 3.0;
        }
      }
    } else if (act.roleId === 'dalang_fraud') {
      const framedPlayer = findPlayer(rawFramedTargetId);
      const halvingNote = dualControlHalved ? ' (ditahan 50% oleh Kasir)' : '';
      const frameNote =
        framerAliveTonight && framedPlayer
          ? framingBlocked
            ? ` • Fitnah #${framedPlayer.seat} gagal.`
            : ` • Fitnah #${framedPlayer.seat} berhasil.`
          : '';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Bobol Kas',
        body: `Kas dibobol -Rp ${actualLoss} Jt${halvingNote}${frameNote}`,
      };
    } else if (act.roleId === 'pemalsu_ttd') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Fitnah',
        body: target
          ? framingBlocked
            ? `Fitnah ke ${tLabel} gagal (otorisasinya dikunci Kasir).`
            : `Fitnah ke ${tLabel} berhasil!`
          : 'Tidak ada target fitnah.',
      };
    } else if (act.roleId === 'orang_dalam') {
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
        (act.roleId === 'auditor_internal' ||
          act.roleId === 'staff_pajak' ||
          act.roleId === 'kepala_gudang' ||
          act.roleId === 'hrd_kepatuhan')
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

  // H2/H3: No framing wording in logs when Tukang Fitnah is not active; never say "dijaga Kasir"
  const fitnahLogPart =
    framerAliveTonight && rawFramedTargetId
      ? ` Fitnah ke ${cleanName(findPlayer(rawFramedTargetId)?.name ?? '-')} (${
          framingBlocked ? 'gagal, otorisasi dikunci Kasir' : 'berhasil'
        }).`
      : '';

  const newLog: MatchLogEntry[] = [
    ...state.matchLog,
    {
      day: state.day,
      phase: 'MALAM',
      text: `${isPro ? scheme.name : 'Bobol Kas'} (-Rp ${actualLoss} Jt${
        dualControlHalved ? ', ditahan 50% oleh Kasir' : ''
      }).${fitnahLogPart} Sisa Kas: Rp ${newCash} Jt.`,
    },
  ];

  const nextState: GameState = {
    ...state,
    phase: 'MORNING',
    phaseRemainingSec: null,
    phaseTotalSec: null,
    readyToVoteIds: [],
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

export function applyHrdSidak(
  state: GameState,
  targetId: string,
  actorId?: string
): GameState {
  const effectiveActorId = actorId ?? state.humanPlayerId;
  const actor = state.players.find((p) => p.id === effectiveActorId);
  const target = state.players.find((p) => p.id === targetId && p.isAlive);
  if (!actor || !actor.isAlive || actor.roleId !== 'hrd_kepatuhan') return state;
  if (state.hrdSidakUsed || !target || target.id === actor.id || state.phase !== 'DAY') return state;

  const appearsSuspicious =
    roleOf(target).faction === 'HITAM' || Boolean(target.isFramedTonight);
  const tName = cleanName(target.name);

  // M3: Only show framing caveat if Tukang Fitnah was actually alive & acted on this day's night
  const framerActedToday = Boolean(
    state.nightActionsHistory[state.day]?.some((a) => a.roleId === 'pemalsu_ttd')
  );
  const revealText = appearsSuspicious
    ? framerActedToday
      ? `${tName} tercatat aktif tengah malam! (Bisa jadi koruptor atau kena fitnah).`
      : `${tName} tercatat aktif tengah malam — KORUPTOR !`
    : `${tName} aman — tidak aktif semalam.`;

  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
    if (botId !== target.id) {
      nextSuspicion[botId][target.id] =
        (nextSuspicion[botId][target.id] ?? 0) + (appearsSuspicious ? 3.2 : -2.5);
    }
  }

  return {
    ...state,
    hrdSidakUsed: true,
    botSuspicion: nextSuspicion,
    stream: [
      ...state.stream,
      {
        id: `sidak-${state.day}-${target.id}`,
        day: state.day,
        phase: 'DAY',
        kind: 'SIDAK_REVEAL',
        title: `CEK ABSEN HRD (${cleanName(actor.name)})`,
        body: revealText,
        isUrgent: appearsSuspicious,
        timestamp: nowTime(),
      },
    ],
    matchLog: [
      ...state.matchLog,
      {
        day: state.day,
        phase: 'SIANG',
        text: `HRD (${cleanName(actor.name)}) buka absen ${tName}: ${
          appearsSuspicious ? 'AKTIF MALAM' : 'AMAN'
        }.`,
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
  let aliveCount = 0;

  for (const p of state.players) {
    if (!p.isAlive) continue;
    aliveCount += 1;
    let vote: string | 'ABSTAIN';
    if (p.isHuman) {
      const rawVote = humanVotesByPlayerId[p.id] ?? 'ABSTAIN';
      // C3: Engine rejects illegal votes (dead target, self-vote, unknown ID)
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

  // Quorum fails ONLY if zero player votes OR strictly > 50% of alive voters chose ABSTAIN
  const isQuorumFailed = maxVotes === 0 || abstainCount > aliveCount / 2;
  const isTie = !isQuorumFailed && topIds.length > 1;
  const eliminatedPlayerId = isQuorumFailed || isTie ? null : topIds[0];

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

  // Orang Dalam drags their marked target out when voted out. Dragged victim does NOT count as a wrong fire.
  let draggedVictim: Player | null = null;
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
      draggedVictim = { ...marked, isAlive: false, firedOnDay: state.day };
      updatedPlayers = updatedPlayers.map((p) => (p.id === marked.id ? draggedVictim! : p));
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
    // M2: Append drag text instead of overwriting role/wrong-fire text
    if (draggedVictim) {
      const dv = draggedVictim as Player;
      resultBody += ` Sebelum keluar, dia menyeret #${dv.seat} ${cleanName(dv.name)} (${roleOf(dv).name}) ikut dipecat.`;
    }
  } else if (isQuorumFailed) {
    resultBody = `Mayoritas pilih lewati (${abstainCount}/${aliveCount}). Tidak ada yang dipecat.`;
  } else {
    resultBody = `Voting seri. Tidak ada yang dipecat.`;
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
        title: `MALAM • HARI ${nextDay}`,
        body: 'Pilih aksimu diam-diam.',
        timestamp: nowTime(),
      },
    ],
  };
}

/**
 * Toggle "Siap Vote" for an alive human player during DAY.
 * Returns updated state and whether >50% of active alive human players are ready to jump straight to VOTE.
 */
export function toggleReadyToVote(
  state: GameState,
  playerId: string,
  excludedPlayerIds?: Set<string>
): { state: GameState; shouldAdvanceToVote: boolean } {
  if (state.phase !== 'DAY') {
    return { state, shouldAdvanceToVote: false };
  }
  const actor = state.players.find((p) => p.id === playerId && p.isAlive && p.isHuman);
  if (!actor) {
    return { state, shouldAdvanceToVote: false };
  }

  const current = state.readyToVoteIds ?? [];
  const nextReady = current.includes(playerId)
    ? current.filter((id) => id !== playerId)
    : [...current, playerId];

  const activeAliveHumans = state.players.filter(
    (p) => p.isAlive && p.isHuman && !(excludedPlayerIds && excludedPlayerIds.has(p.id))
  );
  const effectiveCount = Math.max(1, activeAliveHumans.length);
  const needed = Math.floor(effectiveCount / 2) + 1;
  const activeReadyCount = nextReady.filter(
    (id) => !(excludedPlayerIds && excludedPlayerIds.has(id))
  ).length;
  const shouldAdvanceToVote = activeReadyCount >= needed;

  return {
    state: { ...state, readyToVoteIds: nextReady },
    shouldAdvanceToVote,
  };
}
