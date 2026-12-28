import { BOT_PROFILES } from '../data/botNames';
import { FRAUD_SCHEMES } from '../data/fraudSchemes';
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

const OPINION_ORDER: AuditOpinion[] = ['WTP', 'WDP', 'WDP-', 'PAILIT'];

export function degradeOpinion(current: AuditOpinion): AuditOpinion {
  const idx = OPINION_ORDER.indexOf(current);
  if (idx < 0 || idx >= OPINION_ORDER.length - 1) return 'PAILIT';
  return OPINION_ORDER[idx + 1];
}

function nowTime(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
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
  const humanInitials = humanName
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2) || 'AN';

  const humanPlayer: Player = {
    id: 'p-human',
    seat: 1,
    name: humanName,
    initials: humanInitials,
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
  const botSuspicion: Record<string, Record<string, number>> = {};
  for (const b of bots) {
    botSuspicion[b.id] = {};
    for (const target of players) {
      if (target.id !== b.id) {
        botSuspicion[b.id][target.id] = 0;
      }
    }
  }

  const roleDef = ROLES[options.humanRoleId];
  const introItems: StreamItem[] = [
    {
      id: 'sys-start',
      day: 1,
      phase: 'NIGHT',
      kind: 'SYSTEM',
      title: 'SIDANG AUDIT FORENSIK DIMULAI',
      body: `Identitas rahasiamu: ${roleDef.name} (${roleDef.faction === 'PUTIH' ? 'Tim Putih' : roleDef.faction === 'HITAM' ? 'Sindikat Gelap' : 'Netral Solo'}). Kas awal Rp 1.000 Jt • Opini Audit WTP.`,
      timestamp: nowTime(),
    },
  ];

  // If human is Tim Hitam, reveal Syndicate partners privately
  if (roleDef.faction === 'HITAM') {
    const partners = players
      .filter((p) => p.id !== humanPlayer.id && ROLES[p.roleId].faction === 'HITAM')
      .map((p) => `${p.name} (${ROLES[p.roleId].name})`);
    if (partners.length > 0) {
      introItems.push({
        id: 'sys-syndicate-partners',
        day: 1,
        phase: 'NIGHT',
        kind: 'PRIVATE_REPORT',
        title: 'SALURAN RAHASIA SINDIKAT',
        body: `Rekan Sindikat Gelap kamu: ${partners.join(', ')}. Jaga alibi kalian dan jangan sampai terbongkar!`,
        isPrivate: true,
        timestamp: nowTime(),
      });
    }
  }

  const matchLog: MatchLogEntry[] = [
    {
      day: 1,
      phase: 'MULAI',
      text: `Pertandingan dimulai (${playerCount} pemain). Peran pemain: ${roleDef.name}.`,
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
    humanPlayerId: humanPlayer.id,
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
  // 1. Konsultan Eksternal solo win if just voted out
  if (justEliminated && justEliminated.roleId === 'konsultan_eksternal') {
    return {
      faction: 'SOLO_KONSULTAN',
      title: 'KONSULTAN EKSTERNAL MENANG SOLO!',
      reason: `${justEliminated.name} berhasil memancing forum mem-PHK dirinya dan kabur membawa pesangon besar!`,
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
      reason: 'Seluruh anggota Sindikat Gelap berhasil di-PHK sebelum perusahaan bangkrut.',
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
  } else if (state.opinion === 'PAILIT') {
    baseWinner = {
      faction: 'HITAM',
      title: 'SINDIKAT GELAP MENANG — OPINI PAILIT!',
      reason: 'Opini audit perusahaan jatuh ke status PAILIT akibat kesalahan PHK / kebuntuan sidang.',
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

  // Check Petugas Pajak Independen solo steal at game end
  const independentTax = state.players.find((p) => p.roleId === 'petugas_pajak_independen');
  const dalang = state.players.find((p) => p.roleId === 'dalang_fraud');
  if (independentTax && dalang && state.independentTaxGuessId === dalang.id) {
    return {
      faction: 'SOLO_PAJAK',
      title: 'PETUGAS PAJAK INDEPENDEN MENANG SOLO!',
      reason: `${independentTax.name} tepat menebak ${dalang.name} sebagai Dalang Fraud saat tutup buku dan merebut kemenangan solo!`,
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
  const actions: NightActionSubmission[] = [];

  for (const player of state.players) {
    if (!player.isAlive) continue;
    if (player.isHuman) {
      if (humanSubmission) {
        actions.push(humanSubmission);
      }
    } else {
      actions.push(generateBotNightAction(player, state, rng));
    }
  }

  // 1. Determine Fraud Scheme
  const dalangAction = actions.find((a) => a.fraudSchemeId);
  const schemeId: FraudSchemeId =
    dalangAction?.fraudSchemeId ?? chooseSyndicateFallbackScheme(state, rng);
  const scheme = FRAUD_SCHEMES[schemeId];

  // 2. Kasir Utama Cut-Off protection
  const kasirAction = actions.find((a) => a.roleId === 'kasir_utama');
  const protectedTargetId = kasirAction?.targetId ?? null;

  // 3. Pemalsu Tanda Tangan Stempel Palsu
  const pemalsuAction = actions.find((a) => a.roleId === 'pemalsu_ttd');
  const rawFramedTargetId = pemalsuAction?.targetId ?? null;
  const framingBlocked = Boolean(rawFramedTargetId && rawFramedTargetId === protectedTargetId);
  const effectiveFramedTargetId = framingBlocked ? null : rawFramedTargetId;

  // 4. Makelar Faktur Bodong censor
  const makelarAction = actions.find((a) => a.roleId === 'makelar_faktur');
  const censoredTargetId = makelarAction?.targetId ?? null;

  // 5. Petugas Pajak Independen candidate guess update
  const taxIndepAction = actions.find((a) => a.roleId === 'petugas_pajak_independen');
  const updatedTaxGuess = taxIndepAction?.targetId ?? state.independentTaxGuessId;

  // 6. Cash deduction
  const actualLoss = scheme.cashLoss;
  const newCash = Math.max(0, state.cash - actualLoss);

  const memo: MorningMemo = {
    day: state.day,
    scheme,
    actualLoss,
    wasBlockedByCutoff: framingBlocked,
    cutoffSavedNote: framingBlocked
      ? 'Sistem mencatat upaya pemalsuan stempel malam tadi berhasil dicegah oleh prosedur Cut-Off Kas.'
      : undefined,
    divisionChain: scheme.divisionChain,
  };

  // Update player flags
  const updatedPlayers = state.players.map((p) => ({
    ...p,
    votesReceived: 0,
    isProtectedTonight: p.id === protectedTargetId,
    isFramedTonight: p.id === effectiveFramedTargetId,
    isCensoredToday: p.id === censoredTargetId,
  }));

  const findPlayer = (id?: string | null) => updatedPlayers.find((p) => p.id === id);

  // 7. Generate Private Reports & update Bot Suspicion
  const newReports: PrivateReport[] = [];
  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
  }

  for (const act of actions) {
    const actor = findPlayer(act.actorId);
    if (!actor || !actor.isAlive) continue;
    const isCensored = actor.id === censoredTargetId;
    const target = findPlayer(act.targetId);

    let report: PrivateReport | null = null;

    if (
      act.roleId === 'auditor_internal' ||
      act.roleId === 'staff_pajak' ||
      act.roleId === 'kepala_gudang' ||
      act.roleId === 'hrd_kepatuhan'
    ) {
      if (target) {
        const targetFaction = ROLES[target.roleId].faction;
        const appearsGuilty = targetFaction === 'HITAM' || target.id === effectiveFramedTargetId;

        const skillLabel = ROLES[act.roleId].abilityName;
        const rawBody = appearsGuilty
          ? `Hasil ${skillLabel} pada ${target.name}: TERINDIKASI PENYIMPANGAN! Ditemukan jejak paraf/dokumen janggal (waspadai kemungkinan Stempel Palsu).`
          : `Hasil ${skillLabel} pada ${target.name}: BERSIH. Tidak ditemukan kejanggalan pada berkas maupun akses malamnya.`;

        report = {
          day: state.day,
          recipientId: actor.id,
          title: `Laporan Rahasia — ${skillLabel}`,
          body: isCensored
            ? `[DOKUMEN DISENSOR OLEH MAKELAR FAKTUR] Berkas hasil ${skillLabel} pada ${target.name} teracak dan tidak dapat dibaca pagi ini!`
            : rawBody,
          isSuspiciousResult: isCensored ? false : appearsGuilty,
          isCensored,
          targetName: target.name,
        };

        // Update bot suspicion if actor is a bot and not censored
        if (!actor.isHuman && !isCensored && nextSuspicion[actor.id]) {
          nextSuspicion[actor.id][target.id] =
            (nextSuspicion[actor.id][target.id] ?? 0) + (appearsGuilty ? 3.2 : -1.5);
        }
      }
    } else if (act.roleId === 'kasir_utama') {
      const targetName = target?.name ?? 'akun perusahaan';
      const cutoffMsg = framingBlocked
        ? `Cut-Off pada ${targetName} SUKSES menggagalkan upaya Stempel Palsu malam tadi!`
        : `Akun ${targetName} berhasil dikunci (Cut-Off) sepanjang malam.`;
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Rahasia — Cut-Off & Mutasi Kas',
        body: isCensored
          ? `[DOKUMEN DISENSOR] Catatan mutasi kas pagi ini teracak oleh Makelar Faktur!`
          : `${cutoffMsg} Pencairan mencurigakan tercatat pada ${scheme.expensePost} sebesar -Rp ${actualLoss} Jt.`,
        isCensored,
        targetName: target?.name,
      };
    } else if (act.roleId === 'dalang_fraud') {
      const framedPlayer = findPlayer(rawFramedTargetId);
      const frameNote = framedPlayer
        ? framingBlocked
          ? `Namun Stempel Palsu pada ${framedPlayer.name} GAGAL karena di-Cut-Off Kasir!`
          : `Stempel Palsu berhasil ditanam pada ${framedPlayer.name}.`
        : 'Tidak ada Stempel Palsu yang ditanam malam ini.';
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Jurnal Siluman',
        body: `Skema ${scheme.name} sukses menguras Rp ${actualLoss} Jt. ${frameNote}`,
      };
    } else if (act.roleId === 'pemalsu_ttd') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Stempel Palsu',
        body: target
          ? framingBlocked
            ? `Upaya menanam Stempel Palsu pada ${target.name} DIGAGALKAN oleh Cut-Off Kasir Utama!`
            : `Stempel Palsu sukses ditanam pada berkas ${target.name}. Ia akan tampak bersalah bila diaudit.`
          : 'Tidak ada target Stempel Palsu malam ini.',
      };
    } else if (act.roleId === 'makelar_faktur') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Laporan Sindikat — Sensor Dokumen',
        body: target
          ? `Laporan pagi milik ${target.name} berhasil kamu acak dan sensor!`
          : 'Tidak ada dokumen yang disensor malam ini.',
      };
    } else if (act.roleId === 'konsultan_eksternal') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Catatan Konsultan Eksternal',
        body: `Targetmu: pancing forum sidang untuk mem-PHK kamu lewat voting agar bisa kabur membawa pesangon.`,
      };
    } else if (act.roleId === 'petugas_pajak_independen') {
      report = {
        day: state.day,
        recipientId: actor.id,
        title: 'Catatan Pemeriksa Independen',
        body: target
          ? `Kandidat Dalang Fraud yang kamu tandai saat ini: ${target.name}. Kamu bisa memperbaruinya setiap malam.`
          : 'Belum ada kandidat Dalang Fraud yang ditandai.',
      };
    }

    if (report) {
      newReports.push(report);
    }
  }

  // Stream items for Morning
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

  const humanReport = newReports.find((r) => r.recipientId === state.humanPlayerId);
  if (humanReport) {
    newStream.push({
      id: `report-human-day-${state.day}`,
      day: state.day,
      phase: 'MORNING',
      kind: 'PRIVATE_REPORT',
      title: humanReport.title,
      body: humanReport.body,
      isPrivate: true,
      isUrgent: humanReport.isSuspiciousResult,
      timestamp: nowTime(),
    });
  }

  const newLog: MatchLogEntry[] = [
    ...state.matchLog,
    {
      day: state.day,
      phase: 'MALAM',
      text: `Sindikat menjalankan ${scheme.name} (-Rp ${actualLoss} Jt, Rantai: ${scheme.divisionChain.join(', ')}). ${
        rawFramedTargetId
          ? `Stempel Palsu ke ${findPlayer(rawFramedTargetId)?.name ?? '-'} (${framingBlocked ? 'DIGAGALKAN Cut-Off' : 'BERHASIL'}).`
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

export function applyHrdSidak(state: GameState, targetId: string): GameState {
  const human = state.players.find((p) => p.id === state.humanPlayerId);
  const target = state.players.find((p) => p.id === targetId && p.isAlive);
  if (!human || !human.isAlive || human.roleId !== 'hrd_kepatuhan') return state;
  if (state.hrdSidakUsed || !target || state.phase !== 'DAY') return state;

  const appearsSuspicious =
    ROLES[target.roleId].faction === 'HITAM' || Boolean(target.isFramedTonight);

  const revealText = appearsSuspicious
    ? `SIDAK ABSENSI PUBLIK (${target.name}): TERDETEKSI AKSES MALAM MENCURIGAKAN di ruang arsip/server pukul 01:42 WIB! (Bisa pelaku asli atau korban Stempel Palsu).`
    : `SIDAK ABSENSI PUBLIK (${target.name}): LOG NORMAL — tidak tercatat aktivitas gedung di luar jam kerja malam tadi.`;

  const nextSuspicion: Record<string, Record<string, number>> = {};
  for (const [botId, map] of Object.entries(state.botSuspicion)) {
    nextSuspicion[botId] = { ...map };
    if (botId !== target.id) {
      nextSuspicion[botId][target.id] =
        (nextSuspicion[botId][target.id] ?? 0) + (appearsSuspicious ? 2.8 : -1.8);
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
        title: 'SIDAK ABSENSI HRD — LOG DIBUKA KE SIDANG',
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
        text: `HRD mengaktifkan Sidak Absensi ke ${target.name}: ${appearsSuspicious ? 'AKSES MENCURIGAKAN' : 'NORMAL'}.`,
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
  const votesByVoter: Record<string, string | 'ABSTAIN'> = {};
  const counts: Record<string, number> = {};
  let abstainCount = 0;

  for (const p of state.players) {
    if (!p.isAlive) continue;
    const vote = p.isHuman
      ? humanVote
      : chooseBotVote(p, state, humanAccusedHint, rng);

    votesByVoter[p.id] = vote;
    if (vote === 'ABSTAIN') {
      abstainCount += 1;
    } else {
      counts[vote] = (counts[vote] ?? 0) + 1;
    }
  }

  // Determine top voted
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

  const isTie = maxVotes === 0 || topIds.length > 1 || abstainCount > maxVotes;
  const eliminatedPlayerId = isTie ? null : topIds[0];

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

  if (!eliminatedPlayer) {
    opinionDropped = true;
    newOpinion = degradeOpinion(state.opinion);
  } else {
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
    resultBody = `${ep.name} resmi DI-PHK (${counts[ep.id]} suara). Identitas terungkap: ${epRole.name} — ${factionLabel}.${
      opinionDropped ? ` Opini Audit turun menjadi ${newOpinion}!` : ' Opini Audit tetap aman.'
    }`;
  } else {
    resultBody = `Sidang berakhir SERI / ABSTAIN (${abstainCount} abstain). Tidak ada pegawai di-PHK. Opini Audit turun menjadi ${newOpinion}!`;
  }

  const voteStreamItem: StreamItem = {
    id: `vote-result-day-${state.day}`,
    day: state.day,
    phase: 'VOTE',
    kind: 'VOTE_RESULT',
    title: `PUTUSAN SIDANG OPNAME — HARI ${state.day}`,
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

  // Advance to next Night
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
        body: 'Lampu kantor dipadamkan. Jalankan aksi malam divisimu dengan cermat.',
        timestamp: nowTime(),
      },
    ],
  };
}
