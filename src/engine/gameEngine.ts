import { BOT_PROFILES } from '../data/botNames';
import { EMERGENCY_SKIM_SCHEME, FRAUD_SCHEMES } from '../data/fraudSchemes';
import { getActiveRoleIds, ROLES } from '../data/roles';
import {
  AuditOpinion,
  FraudSchemeId,
  GameState,
  MatchLogEntry,
  MorningMemo,
  NightActionSubmission,
  Player,
  PrivateReport,
  RoleId,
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

/** Standar Audit SA 700 / SA 705 */
const OPINION_ORDER: AuditOpinion[] = ['WTP', 'WDP', 'TW', 'TMP'];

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

export function degradeOpinion(current: AuditOpinion): AuditOpinion {
  const idx = OPINION_ORDER.indexOf(current);
  if (idx < 0 || idx >= OPINION_ORDER.length - 1) return 'TMP';
  return OPINION_ORDER[idx + 1];
}

function nowTime(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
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

export interface InitMatchOptions {
  humanName?: string;
  humanRoleId: RoleId;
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
  expansionEnabled?: boolean;
  playerCount?: number;
  rng?: RngFn;
}

export function initMatch(options: InitMatchOptions): GameState {
  const rng = options.rng ?? Math.random;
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
    expansionEnabled,
    playerCount,
    isMultiplayer: false,
  });
}

export function initMultiplayerMatch(options: InitMultiplayerMatchOptions): GameState {
  const rng = options.rng ?? Math.random;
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
    expansionEnabled,
    playerCount: targetCount,
    isMultiplayer: true,
    roomCode: options.roomCode,
  });
}

function buildInitialState(args: {
  players: Player[];
  humanPlayerId: string;
  expansionEnabled: boolean;
  playerCount: number;
  isMultiplayer: boolean;
  roomCode?: string;
}): GameState {
  const { players, humanPlayerId, expansionEnabled, playerCount, isMultiplayer, roomCode } = args;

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
        ? `SIDANG KOMITE AUDIT • ROOM ${roomCode}`
        : 'SIDANG KOMITE AUDIT DIMULAI',
      body: `Kas Rp 1.000 Jt • Opini WTP • ${playerCount} kursi aktif.`,
      timestamp: nowTime(),
    },
  ];

  for (const hp of players.filter((p) => p.isHuman)) {
    const roleDef = ROLES[hp.roleId];
    introItems.push({
      id: `sys-id-${hp.id}`,
      day: 1,
      phase: 'NIGHT',
      kind: 'PRIVATE_REPORT',
      recipientId: hp.id,
      isPrivate: true,
      title: 'IDENTITAS RAHASIA KAMU',
      body: `${roleDef.name} (${
        roleDef.faction === 'PUTIH'
          ? 'Tim Putih'
          : roleDef.faction === 'HITAM'
          ? 'Sindikat Gelap'
          : 'Netral Solo'
      }) — ${roleDef.abilityName}.`,
      timestamp: nowTime(),
    });

    if (roleDef.faction === 'HITAM') {
      const partners = players
        .filter((p) => p.id !== hp.id && ROLES[p.roleId].faction === 'HITAM')
        .map((p) => `${p.name} (${ROLES[p.roleId].name})`);
      if (partners.length > 0) {
        introItems.push({
          id: `sys-syndicate-${hp.id}`,
          day: 1,
          phase: 'NIGHT',
          kind: 'PRIVATE_REPORT',
          recipientId: hp.id,
          isPrivate: true,
          title: 'SALURAN RAHASIA SINDIKAT',
          body: `Rekan Sindikat Gelap: ${partners.join(', ')}.`,
          timestamp: nowTime(),
        });
      }
    }
  }

  const matchLog: MatchLogEntry[] = [
    {
      day: 1,
      phase: 'MULAI',
      text: `Pertandingan ${isMultiplayer ? `Multiplayer (Room ${roomCode})` : 'Solo'} dimulai (${playerCount} pemain).`,
    },
  ];

  return {
    phase: 'NIGHT',
    day: 1,
    maxDays: 4,
    cash: 1000,
    opinion: 'WTP',
    expansionEnabled,
    playerCount,
    players,
    humanPlayerId,
    isMultiplayer,
    roomCode,
    hrdSidakUsed: false,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
    currentMemo: null,
    privateReports: [],
    stream: introItems,
    matchLog,
    lastVoteTally: null,
    winner: null,
    independentTaxGuessId: null,
    nightActionsHistory: {},
    botSuspicion,
  };
}

export function checkWinCondition(
  state: GameState,
  justEliminated?: Player | null
): WinnerInfo | null {
  if (justEliminated && justEliminated.roleId === 'konsultan_eksternal') {
    return {
      faction: 'SOLO_KONSULTAN',
      title: 'KONSULTAN EKSTERNAL MENANG SOLO!',
      reason: `${justEliminated.name} berhasil diputus PHK oleh Komite Audit dan kabur membawa pesangon besar!`,
      winnerPlayerIds: [justEliminated.id],
    };
  }

  const alivePlayers = state.players.filter((p) => p.isAlive);
  const aliveBlack = alivePlayers.filter((p) => ROLES[p.roleId].faction === 'HITAM');
  const aliveWhite = alivePlayers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');

  let baseWinner: WinnerInfo | null = null;

  if (aliveBlack.length === 0) {
    baseWinner = {
      faction: 'PUTIH',
      title: 'TIM PUTIH MENANG — SINDIKAT DIBERSIHKAN!',
      reason: 'Seluruh anggota Sindikat Gelap berhasil di-PHK oleh Komite Audit.',
      winnerPlayerIds: state.players
        .filter((p) => ROLES[p.roleId].faction === 'PUTIH')
        .map((p) => p.id),
    };
  } else if (state.cash <= 0) {
    baseWinner = {
      faction: 'HITAM',
      title: 'SINDIKAT GELAP MENANG — KAS HABIS!',
      reason: 'Kas perusahaan terkuras hingga Rp 0 Jt akibat rentetan fraud korporasi.',
      winnerPlayerIds: state.players
        .filter((p) => ROLES[p.roleId].faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (state.opinion === 'TMP') {
    baseWinner = {
      faction: 'HITAM',
      title: 'SINDIKAT GELAP MENANG — OPINI TMP (DISCLAIMER)!',
      reason: 'Opini audit jatuh ke TMP (Tidak Menyatakan Pendapat) akibat rentetan salah PHK — krisis tata kelola total.',
      winnerPlayerIds: state.players
        .filter((p) => ROLES[p.roleId].faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (aliveBlack.length >= aliveWhite.length) {
    baseWinner = {
      faction: 'HITAM',
      title: 'SINDIKAT GELAP MENANG — KANTOR DIKUASAI!',
      reason: 'Jumlah Sindikat Gelap sudah menyamai atau melebihi pegawai Tim Putih yang tersisa.',
      winnerPlayerIds: state.players
        .filter((p) => ROLES[p.roleId].faction === 'HITAM')
        .map((p) => p.id),
    };
  } else if (state.phase === 'VOTE' && state.day >= state.maxDays) {
    baseWinner = {
      faction: 'PUTIH',
      title: 'TIM PUTIH MENANG — TUTUP BUKU SELAMAT!',
      reason: `Perusahaan bertahan hingga Tutup Buku Hari ke-${state.maxDays} dengan sisa kas Rp ${state.cash} Jt dan Opini ${state.opinion}.`,
      winnerPlayerIds: state.players
        .filter((p) => ROLES[p.roleId].faction === 'PUTIH')
        .map((p) => p.id),
    };
  }

  if (!baseWinner) return null;

  const independentTax = state.players.find((p) => p.roleId === 'petugas_pajak_independen');
  const dalang = state.players.find((p) => p.roleId === 'dalang_fraud');
  if (independentTax && dalang && state.independentTaxGuessId === dalang.id) {
    return {
      faction: 'SOLO_PAJAK',
      title: 'PETUGAS PAJAK INDEPENDEN MENANG SOLO!',
      reason: `${independentTax.name} tepat menebak ${dalang.name} sebagai Dalang Fraud saat tutup buku!`,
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

  const actions: NightActionSubmission[] = [];

  for (const player of state.players) {
    if (!player.isAlive) continue;
    if (player.isHuman) {
      const sub = humanSubmissionsByPlayerId[player.id];
      actions.push(sub ?? generateBotNightAction(player, state, rng));
    } else {
      actions.push(generateBotNightAction(player, state, rng));
    }
  }

  // 1. Check if Dalang Fraud is alive; if dead, remaining syndicate can only execute Emergency Skim (-Rp 100 Jt)
  const dalangPlayer = state.players.find((p) => p.roleId === 'dalang_fraud');
  const dalangAlive = Boolean(dalangPlayer?.isAlive);
  const dalangAction = actions.find((a) => a.fraudSchemeId);

  let isEmergencySkim = false;
  let scheme = EMERGENCY_SKIM_SCHEME;
  if (dalangAlive) {
    const schemeId: FraudSchemeId =
      dalangAction?.fraudSchemeId ?? chooseSyndicateFallbackScheme(state, rng);
    scheme = FRAUD_SCHEMES[schemeId];
  } else {
    isEmergencySkim = true;
    scheme = EMERGENCY_SKIM_SCHEME;
  }

  // 2. Kasir Utama Dual Control
  const kasirAction = actions.find((a) => a.roleId === 'kasir_utama');
  const protectedTargetId = kasirAction?.targetId ?? null;
  const dualControlHalved = Boolean(
    dalangAlive && dalangPlayer && protectedTargetId === dalangPlayer.id
  );

  // 3. Pemalsu Tanda Tangan Stempel Palsu
  const pemalsuAction = actions.find((a) => a.roleId === 'pemalsu_ttd');
  const rawFramedTargetId = pemalsuAction?.targetId ?? null;
  const framingBlocked = Boolean(rawFramedTargetId && rawFramedTargetId === protectedTargetId);
  const effectiveFramedTargetId = framingBlocked ? null : rawFramedTargetId;

  // 4. Makelar Faktur Bodong censor
  const makelarAction = actions.find((a) => a.roleId === 'makelar_faktur');
  const censoredTargetId = makelarAction?.targetId ?? null;

  // 5. Petugas Pajak Independen guess
  const taxIndepAction = actions.find((a) => a.roleId === 'petugas_pajak_independen');
  const updatedTaxGuess = taxIndepAction?.targetId ?? state.independentTaxGuessId;

  // 6. Cash deduction (halved if Kasir Dual Control locked Dalang Fraud!)
  const actualLoss = dualControlHalved ? Math.round(scheme.cashLoss / 2) : scheme.cashLoss;
  const newCash = Math.max(0, state.cash - actualLoss);

  const updatedPlayers = state.players.map((p) => ({
    ...p,
    votesReceived: 0,
    isProtectedTonight: p.id === protectedTargetId,
    isFramedTonight: p.id === effectiveFramedTargetId,
    isCensoredToday: p.id === censoredTargetId,
  }));

  const findPlayer = (id?: string | null) => updatedPlayers.find((p) => p.id === id);
  const framedVictim = findPlayer(effectiveFramedTargetId);

  const cutoffNotes: string[] = [];
  if (dualControlHalved) {
    cutoffNotes.push('Sebagian dana (50%) berhasil ditahan oleh Dual Control Kasir Utama!');
  }
  if (framingBlocked) {
    cutoffNotes.push('Upaya pemalsuan stempel malam tadi digagalkan oleh Dual Control Kasir Utama.');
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
    cutoffSavedNote: cutoffNotes.length > 0 ? cutoffNotes.join(' ') : undefined,
    divisionChain: scheme.divisionChain,
  };

  // 7. Generate Mechanically Distinct Private Reports & update Bot Suspicion
  const newReports: PrivateReport[] = [];
  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
  }

  // Subtle public forensic lead from Stempel Palsu nudges White bots' suspicion
  if (framedVictim) {
    for (const bot of updatedPlayers.filter((p) => !p.isHuman && p.isAlive)) {
      if (ROLES[bot.roleId].faction === 'PUTIH' && bot.id !== framedVictim.id && nextSuspicion[bot.id]) {
        nextSuspicion[bot.id][framedVictim.id] =
          (nextSuspicion[bot.id][framedVictim.id] ?? 0) + 1.3;
      }
    }
  }

  for (const act of actions) {
    const actor = findPlayer(act.actorId);
    if (!actor || !actor.isAlive) continue;
    const isCensored = actor.id === censoredTargetId;
    const target = findPlayer(act.targetId);

    let report: PrivateReport | null = null;

    if (act.roleId === 'auditor_internal' && target) {
      const tRole = ROLES[target.roleId];
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const inChain = tRole.divisionTag ? scheme.divisionChain.includes(tRole.divisionTag) : false;
      const chainNote = inChain
        ? 'Divisinya MASUK dalam Rantai 3 Divisi pagi ini.'
        : 'Divisinya tidak terikat langsung pada Rantai 3 Divisi pagi ini.';

      const rawBody = appearsGuilty
        ? `Vouching Otorisasi ${target.name}: TERINDIKASI PENYIMPANGAN! Ditemukan jejak otorisasi janggal (waspadai Stempel Palsu). ${chainNote}`
        : `Vouching Otorisasi ${target.name}: BERSIH. Otorisasi dokumen normal. ${chainNote}`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Rahasia — Audit Jejak (Vouching)',
        body: isCensored ? `[DISENSOR MAKELAR] Berkas vouching ${target.name} teracak!` : rawBody,
        isSuspiciousResult: isCensored ? false : appearsGuilty,
        isCensored,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'staff_pajak' && target) {
      const tRole = ROLES[target.roleId];
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const docType =
        scheme.id === 'karyawan_hantu' ? 'Slip PPh 21 & daftar payroll' : 'Faktur pajak, NPWP & kwitansi';
      const rawBody = appearsGuilty
        ? `Uji Faktur ${target.name}: TIDAK VALID! ${docType} mencurigakan (waspadai Stempel Palsu).`
        : `Uji Faktur ${target.name}: SAH & COCOK. ${docType} sesuai pelaporan pajak.`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Rahasia — Uji Faktur Pajak',
        body: isCensored ? `[DISENSOR MAKELAR] Berkas faktur ${target.name} teracak!` : rawBody,
        isSuspiciousResult: isCensored ? false : appearsGuilty,
        isCensored,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'kepala_gudang' && target) {
      const tRole = ROLES[target.roleId];
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const rawBody = appearsGuilty
        ? `Opname Fisik ${target.name}: SELISIH FISIK DITEMUKAN! Berita acara stok/aset pada berkasnya janggal (waspadai Stempel Palsu).`
        : `Opname Fisik ${target.name}: COCOK. Fisik stok & aset pada tanggung jawabnya sesuai kartu gudang.`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Rahasia — Opname Fisik Aset',
        body: isCensored ? `[DISENSOR MAKELAR] Kartu opname ${target.name} teracak!` : rawBody,
        isSuspiciousResult: isCensored ? false : appearsGuilty,
        isCensored,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'hrd_kepatuhan' && target) {
      const tRole = ROLES[target.roleId];
      const appearsGuilty = tRole.faction === 'HITAM' || target.id === effectiveFramedTargetId;
      const rawBody = appearsGuilty
        ? `Log Akses ERP ${target.name}: TERDETEKSI LOGIN JAM GELAP (01:30–02:15 WIB)! Waspadai kemungkinan akun ditempeli Stempel Palsu.`
        : `Log Akses ERP ${target.name}: OFFLINE NORMAL. Tidak ada login di luar jam kantor.`;

      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Rahasia — Log Akses ERP',
        body: isCensored ? `[DISENSOR MAKELAR] Log absensi ${target.name} teracak!` : rawBody,
        isSuspiciousResult: isCensored ? false : appearsGuilty,
        isCensored,
        targetId: target.id,
        targetName: target.name,
      };
    } else if (act.roleId === 'kasir_utama') {
      const targetName = target?.name ?? 'akun perusahaan';
      let dcStatus = `Dual Control mengunci akun ${targetName} sepanjang malam.`;
      if (dualControlHalved) {
        dcStatus = `DUAL CONTROL MEMBLOKIR 50% DANA! ${targetName} terdeteksi melakukan transfer gelap dan berhasil ditahan separuhnya!`;
      } else if (framingBlocked) {
        dcStatus = `Dual Control pada ${targetName} SUKSES menggagalkan upaya Stempel Palsu malam tadi!`;
      }
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Eksklusif Kasir — Dual Control & Mutasi',
        body: isCensored
          ? `[DISENSOR MAKELAR] Catatan mutasi rekening teracak!`
          : `${dcStatus} Info Eksklusif: ${scheme.bankAccountDetail} (-Rp ${actualLoss} Jt).`,
        isDualControl: true,
        isSuspiciousResult: isCensored ? false : dualControlHalved,
        isCensored,
        targetId: target?.id,
        targetName: target?.name,
      };

      // Update Kasir bot suspicion accurately!
      if (!actor.isHuman && !isCensored && target && nextSuspicion[actor.id]) {
        if (dualControlHalved) {
          nextSuspicion[actor.id][target.id] = (nextSuspicion[actor.id][target.id] ?? 0) + 5.0;
        } else if (framingBlocked) {
          // Victim of framing is innocent White Team!
          nextSuspicion[actor.id][target.id] = (nextSuspicion[actor.id][target.id] ?? 0) - 3.0;
        }
      }
    } else if (act.roleId === 'dalang_fraud') {
      const framedPlayer = findPlayer(rawFramedTargetId);
      const halvingNote = dualControlHalved
        ? ' Dual Control Kasir menahan 50% dana!'
        : '';
      const frameNote = framedPlayer
        ? framingBlocked
          ? ` Stempel Palsu ke ${framedPlayer.name} GAGAL (Dual Control).`
          : ` Stempel Palsu berhasil ditanam di berkas ${framedPlayer.name}.`
        : '';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Jurnal Siluman',
        body: `Skema ${scheme.name} menguras Rp ${actualLoss} Jt.${halvingNote}${frameNote}`,
      };
    } else if (act.roleId === 'pemalsu_ttd') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Stempel Palsu',
        body: target
          ? framingBlocked
            ? `Stempel Palsu pada ${target.name} DIGAGALKAN oleh Dual Control Kasir!`
            : `Stempel Palsu sukses ditanam pada ${target.name} (jejak muncul di Memo Pagi).${
                isEmergencySkim ? ' Tanpa Dalang, hanya Penutupan Jejak Darurat (-Rp 100 Jt) yang berjalan.' : ''
              }`
          : 'Tidak ada target Stempel Palsu malam ini.',
      };
    } else if (act.roleId === 'makelar_faktur') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Sensor Dokumen',
        body: target
          ? `Laporan pagi milik ${target.name} berhasil disensor!`
          : 'Tidak ada dokumen yang disensor malam ini.',
      };
    } else if (act.roleId === 'konsultan_eksternal') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Catatan Konsultan Eksternal',
        body: 'Pancing Sidang Komite Audit untuk mem-PHK dirimu agar menang solo membawa pesangon.',
      };
    } else if (act.roleId === 'petugas_pajak_independen') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Catatan Pemeriksa Independen',
        body: target
          ? `Kandidat Dalang Fraud ditandai: ${target.name}.`
          : 'Belum ada kandidat Dalang Fraud yang ditandai.',
      };
    }

    if (report) {
      newReports.push(report);
      // Update investigator bot suspicion (excluding Kasir, already handled above)
      if (
        !actor.isHuman &&
        !isCensored &&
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
    title: `MEMO AUDIT PAGI — HARI ${state.day}`,
    body: scheme.headline,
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

  const newLog: MatchLogEntry[] = [
    ...state.matchLog,
    {
      day: state.day,
      phase: 'MALAM',
      text: `${isEmergencySkim ? '[Darurat Tanpa Dalang] ' : ''}${scheme.name} (-Rp ${actualLoss} Jt${
        dualControlHalved ? ', dipotong 50% oleh Dual Control Kasir' : ''
      }, Rantai: ${scheme.divisionChain.join(', ')}). ${
        rawFramedTargetId
          ? `Stempel Palsu ke ${findPlayer(rawFramedTargetId)?.name ?? '-'} (${
              framingBlocked ? 'DIBLOKIR Dual Control' : 'BERHASIL — jejak di Memo Pagi'
            }).`
          : 'Tanpa Stempel Palsu.'
      } Sisa Kas: Rp ${newCash} Jt.`,
    },
  ];

  const nextState: GameState = {
    ...state,
    phase: 'MORNING',
    cash: newCash,
    players: updatedPlayers,
    selectedTargetId: null,
    selectedFraudSchemeId: null,
    currentMemo: memo,
    privateReports: [...state.privateReports, ...newReports],
    stream: newStream,
    matchLog: newLog,
    independentTaxGuessId: updatedTaxGuess,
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
  if (state.hrdSidakUsed || !target || state.phase !== 'DAY') return state;

  const appearsSuspicious =
    ROLES[target.roleId].faction === 'HITAM' || Boolean(target.isFramedTonight);

  const revealText = appearsSuspicious
    ? `SIDAK ABSENSI (${target.name.replace(' (Bot)', '')}): TERDETEKSI LOGIN ERP JAM GELAP pukul 01:42 WIB! (Pelaku atau korban Stempel Palsu).`
    : `SIDAK ABSENSI (${target.name.replace(' (Bot)', '')}): LOG NORMAL — tidak tercatat akses ERP di luar jam kerja.`;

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
        title: `SIDAK ABSENSI HRD (${actor.name.replace(' (Bot)', '')})`,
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
        text: `HRD (${actor.name}) mengaktifkan Sidak Absensi ke ${target.name}: ${
          appearsSuspicious ? 'LOGIN JAM GELAP' : 'NORMAL'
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

  const votesByVoter: Record<string, string | 'ABSTAIN'> = {};
  const counts: Record<string, number> = {};
  let abstainCount = 0;
  let aliveCount = 0;

  for (const p of state.players) {
    if (!p.isAlive) continue;
    aliveCount += 1;
    const vote = p.isHuman
      ? humanVotesByPlayerId[p.id] ?? 'ABSTAIN'
      : chooseBotVote(p, state, humanAccusedHint, rng);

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

  const updatedPlayers = state.players.map((p) => {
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

  // Audit Opinion ONLY drops when an innocent (non-Syndicate, non-Konsultan) player is wrongly fired!
  // Tie votes and Abstain quorum failures keep Audit Opinion SAFE.
  if (eliminatedPlayer) {
    const firedRole = ROLES[(eliminatedPlayer as Player).roleId];
    if (firedRole.faction !== 'HITAM' && firedRole.id !== 'konsultan_eksternal') {
      opinionDropped = true;
      newOpinion = degradeOpinion(state.opinion);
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
  };

  let resultBody = '';
  if (eliminatedPlayer) {
    const ep = eliminatedPlayer as Player;
    const epRole = ROLES[ep.roleId];
    const factionLabel =
      epRole.faction === 'HITAM'
        ? 'SINDIKAT GELAP (TEPAT SASARAN!)'
        : epRole.faction === 'PUTIH'
        ? 'TIM PUTIH (SALAH PHK!)'
        : 'NETRAL SOLO';
    resultBody = `${ep.name.replace(' (Bot)', '')} resmi DI-PHK (${counts[ep.id]} suara). Identitas: ${epRole.name} — ${factionLabel}.${
      opinionDropped ? ` Opini Audit turun ke ${newOpinion}!` : ` Opini Audit tetap ${newOpinion}.`
    }`;
  } else if (isQuorumFailed) {
    resultBody = `KUORUM TIDAK TERCAPAI — MAYORITAS ABSTAIN (${abstainCount}/${aliveCount}). Tidak ada yang di-PHK. Opini Audit tetap ${newOpinion}.`;
  } else {
    resultBody = `VOTING SEIMBANG — TIDAK ADA YANG DI-PHK (${abstainCount} abstain). Opini Audit tetap ${newOpinion}.`;
  }

  const voteStreamItem: StreamItem = {
    id: `vote-result-day-${state.day}`,
    day: state.day,
    phase: 'VOTE',
    kind: 'VOTE_RESULT',
    title: `PUTUSAN KOMITE AUDIT — HARI ${state.day}`,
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
    opinion: newOpinion,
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
    stream: [
      ...postVoteState.stream,
      {
        id: `sys-night-${nextDay}`,
        day: nextDay,
        phase: 'NIGHT',
        kind: 'SYSTEM',
        title: `MALAM HARI ${nextDay} — JAM POSTING GELAP`,
        body: 'Jalankan aksi malam divisimu.',
        timestamp: nowTime(),
      },
    ],
  };
}
