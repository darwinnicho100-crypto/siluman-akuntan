import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { ROLES } from '../data/roles';
import {
  FraudSchemeId,
  GameState,
  NightActionSubmission,
  Player,
  StreamItem,
} from '../types/game';

export type RngFn = () => number;

function pickRandom<T>(items: T[], rng: RngFn): T {
  return items[Math.floor(rng() * items.length)];
}

export function generateBotNightAction(
  bot: Player,
  state: GameState,
  rng: RngFn = Math.random
): NightActionSubmission {
  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
  const role = ROLES[bot.roleId];

  if (bot.roleId === 'dalang_fraud') {
    const usedSchemes = new Set(
      Object.values(state.nightActionsHistory)
        .flat()
        .map((a) => a.fraudSchemeId)
        .filter(Boolean)
    );
    const unused = FRAUD_SCHEME_LIST.filter((s) => !usedSchemes.has(s.id));
    const pool = unused.length > 0 ? unused : FRAUD_SCHEME_LIST;
    const chosen = pickRandom(pool, rng);
    return { actorId: bot.id, roleId: bot.roleId, fraudSchemeId: chosen.id };
  }

  if (bot.roleId === 'pemalsu_ttd') {
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const target = whiteTargets.length > 0 ? pickRandom(whiteTargets, rng) : pickRandom(aliveOthers, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (bot.roleId === 'makelar_faktur') {
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const target = whiteTargets.length > 0 ? pickRandom(whiteTargets, rng) : pickRandom(aliveOthers, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (bot.roleId === 'kasir_utama') {
    // Smart Dual Control: either protect a trusted/self account OR lock a top suspect to intercept 50% Dalang transfer
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const aliveAll = state.players.filter((p) => p.isAlive);
    // Avoid randomly protecting someone we mildly suspect unless we are intentionally locking the #1 suspect
    const sortedBySusp = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    const topSuspect = sortedBySusp[0];
    if (topSuspect && (suspMap[topSuspect.id] ?? 0) >= 2.0 && rng() < 0.65) {
      // Lock top suspect to intercept 50% transfer if they are Dalang
      return { actorId: bot.id, roleId: bot.roleId, targetId: topSuspect.id };
    }
    const lowSuspPool = aliveAll.filter((p) => (suspMap[p.id] ?? 0) <= 0.5);
    const pool = lowSuspPool.length > 0 ? lowSuspPool : aliveAll;
    const target = pickRandom(pool, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (role.needsNightTarget && aliveOthers.length > 0) {
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const sorted = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    const topPool = sorted.slice(0, Math.min(3, sorted.length));
    const target = pickRandom(topPool, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target.id };
  }

  return { actorId: bot.id, roleId: bot.roleId };
}

export function chooseSyndicateFallbackScheme(
  state: GameState,
  rng: RngFn = Math.random
): FraudSchemeId {
  const usedSchemes = new Set(
    Object.values(state.nightActionsHistory)
      .flat()
      .map((a) => a.fraudSchemeId)
      .filter(Boolean)
  );
  const unused = FRAUD_SCHEME_LIST.filter((s) => !usedSchemes.has(s.id));
  const pool = unused.length > 0 ? unused : FRAUD_SCHEME_LIST;
  return pickRandom(pool, rng).id;
}

/**
 * Automatically chooses a target for HRD Bot's 1x Sidak Absensi during Day 2 or Day 3.
 */
export function chooseBotHrdSidakTarget(
  state: GameState,
  rng: RngFn = Math.random
): { actorId: string; targetId: string } | null {
  if (state.hrdSidakUsed || state.phase !== 'DAY') return null;
  if (state.day < 2) return null; // Save 1x Sidak for Day 2+ when clues exist

  const hrdBot = state.players.find(
    (p) => p.isAlive && !p.isHuman && p.roleId === 'hrd_kepatuhan'
  );
  if (!hrdBot) return null;

  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== hrdBot.id);
  if (aliveOthers.length === 0) return null;

  // Trigger on Day 2 with 75% probability, or guaranteed on Day 3+
  if (state.day === 2 && rng() > 0.75) return null;

  const suspMap = state.botSuspicion[hrdBot.id] ?? {};
  const sorted = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
  return { actorId: hrdBot.id, targetId: sorted[0].id };
}

export function generateBotDayMessages(
  state: GameState,
  rng: RngFn = Math.random
): StreamItem[] {
  const aliveBots = state.players.filter((p) => p.isAlive && !p.isHuman);
  if (aliveBots.length === 0 || !state.currentMemo) return [];

  const memo = state.currentMemo;
  const chain = memo.divisionChain;
  const schemeName = memo.scheme.name;
  const framedLead = memo.framedLeadPlayerName;
  const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  const shuffled = [...aliveBots].sort(() => rng() - 0.5);
  const speakers = shuffled.slice(0, Math.min(aliveBots.length, 4));
  const messages: StreamItem[] = [];

  for (let i = 0; i < speakers.length; i++) {
    const bot = speakers[i];
    const role = ROLES[bot.roleId];
    const report = state.privateReports.find((r) => r.day === state.day && r.recipientId === bot.id);
    const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const topSuspect = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0))[0];

    let body = '';

    if (role.faction === 'HITAM') {
      const whiteOthers = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
      const scapegoat =
        (framedLead && whiteOthers.find((p) => p.name === framedLead)) ||
        (whiteOthers.length > 0 ? pickRandom(whiteOthers, rng) : topSuspect);
      const cleanName = scapegoat?.name.replace(' (Bot)', '') ?? 'beberapa staf';
      const lines = framedLead
        ? [
            `Di Memo Pagi ada jejak paraf mengarah ke ${framedLead.replace(' (Bot)', '')}. Tolong jelaskan alibimu soal ${schemeName}!`,
            `Rantai ${chain.join(' — ')} bocor lagi, dan berkas ${cleanName} paling janggal pagi ini.`,
          ]
        : [
            `Kasus ${schemeName} menyeret rantai ${chain.join(' — ')}. Aku curiga pada alibi ${cleanName}.`,
            `Bagianku sudah rekonsiliasi dan cocok. Justru ${cleanName} belum menjelaskan posisinya.`,
          ];
      body = pickRandom(lines, rng);
    } else if (role.faction === 'NETRAL') {
      if (bot.roleId === 'konsultan_eksternal') {
        body = `Memo ${schemeName} ini terlalu dibesar-besarkan. Kenapa kalian sibuk menyalahkan rantai ${chain.join(', ')}?`;
      } else {
        body = `Dari pola ${schemeName}, Dalang Fraud pasti bersembunyi di balik alibi ${chain[0]} dan ${chain[1]}.`;
      }
    } else if (bot.roleId === 'kasir_utama') {
      // Kasir bot NEVER claims an investigation clean-check; speaks strictly about Dual Control & bank account
      const lockedName = report?.targetName?.replace(' (Bot)', '') ?? 'satu akun';
      if (memo.dualControlHalved) {
        body = `Dual Control-ku pada ${lockedName} malam tadi berhasil menahan 50% transfer fraud! ${lockedName} sangat kuat terindikasi Dalang Fraud!`;
      } else if (memo.wasBlockedByCutoff) {
        body = `Dual Control-ku pada ${lockedName} malam tadi berhasil memblokir upaya Stempel Palsu! Jadi ${lockedName} jelas ditarget sindikat.`;
      } else if (report?.isCensored) {
        body = `Catatan mutasi rekeningku disensor Makelar Faktur pagi ini. Hati-hati saat voting Komite Audit!`;
      } else {
        body = `Akun ${lockedName} sudah kukunci pakai Dual Control malam tadi. Mutasi bobol tercatat di ${memo.scheme.expensePost}.`;
      }
    } else {
      // Investigator White Team bots (Auditor, Pajak, Gudang, HRD)
      if (report && !report.isCensored && report.isSuspiciousResult && report.targetName) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = `Hasil ${role.abilityName} malam tadi menemukan kejanggalan kuat pada ${tName}. Pelaku atau korban Stempel Palsu — jelaskan alibimu, ${tName}!`;
      } else if (report && !report.isCensored && report.targetName) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = framedLead
          ? `Berkas ${tName} bersih dari ${role.abilityName} malamku. Soal jejak ${framedLead.replace(' (Bot)', '')} di Memo Pagi, hati-hati jebakan Stempel Palsu!`
          : `Hasil ${role.abilityName} pada ${tName} bersih. Mari cek rantai ${chain.join(' → ')} untuk ${schemeName}.`;
      } else if (report?.isCensored) {
        body = `Laporan pagi divisiku disensor Makelar Faktur! Kita harus hati-hati di Sidang Komite Audit.`;
      } else {
        body = `Rantai 3 Divisi pagi ini: ${chain.join(', ')}. Jangan sampai salah PHK dan menurunkan Opini Audit.`;
      }
    }

    messages.push({
      id: `bot-chat-${state.day}-${bot.id}-${i}`,
      day: state.day,
      phase: 'DAY',
      kind: 'CHAT',
      senderId: bot.id,
      senderName: bot.name,
      senderSeat: bot.seat,
      body,
      timestamp: nowStr,
    });
  }

  return messages;
}

export function chooseBotVote(
  bot: Player,
  state: GameState,
  humanTargetHint?: string | null,
  rng: RngFn = Math.random
): string | 'ABSTAIN' {
  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
  if (aliveOthers.length === 0) return 'ABSTAIN';

  const role = ROLES[bot.roleId];
  const suspMap = state.botSuspicion[bot.id] ?? {};

  if (role.faction === 'HITAM') {
    // Syndicate coordinates onto framed target or highest-suspicion White Team player
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction !== 'HITAM');
    if (whiteTargets.length === 0) return 'ABSTAIN';
    const framed = whiteTargets.find((p) => p.isFramedTonight);
    if (framed && rng() < 0.85) return framed.id;
    const sorted = [...whiteTargets].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    return sorted[0].id;
  }

  // White Team & Neutral bots: prioritize actual evidence (suspicion map) with minimal random noise
  const scored = aliveOthers.map((p) => {
    let score = suspMap[p.id] ?? 0;
    if (humanTargetHint && p.id === humanTargetHint) {
      score += 0.45;
    }
    score += rng() * 0.25; // tight deterministic tiebreaker, no reckless random noise
    return { player: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];

  // If bot has zero positive evidence on Day 1, lean Abstain rather than reckless wrongful firing
  if (top.score < 0.65 && state.day === 1) {
    return 'ABSTAIN';
  }

  return top.player.id;
}
