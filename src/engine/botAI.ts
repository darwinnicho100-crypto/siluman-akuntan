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

  if (bot.roleId === 'orang_dalam') {
    const prev = state.players.find((p) => p.id === state.orangDalamTargetId && p.isAlive);
    if (prev && prev.id !== bot.id) {
      return { actorId: bot.id, roleId: bot.roleId, targetId: prev.id };
    }
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const target = whiteTargets.length > 0 ? pickRandom(whiteTargets, rng) : pickRandom(aliveOthers, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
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
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const aliveAll = state.players.filter((p) => p.isAlive);
    const sortedBySusp = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    const topSuspect = sortedBySusp[0];
    if (topSuspect && (suspMap[topSuspect.id] ?? 0) >= 2.0 && rng() < 0.65) {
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
 * Automatically chooses a target for HRD Bot's 1x Cek Absen during Day 2 or Day 3.
 */
export function chooseBotHrdSidakTarget(
  state: GameState,
  rng: RngFn = Math.random
): { actorId: string; targetId: string } | null {
  if (state.hrdSidakUsed || state.phase !== 'DAY') return null;
  if (state.day < 2) return null;

  const hrdBot = state.players.find(
    (p) => p.isAlive && !p.isHuman && p.roleId === 'hrd_kepatuhan'
  );
  if (!hrdBot) return null;

  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== hrdBot.id);
  if (aliveOthers.length === 0) return null;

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

  const isPro = state.ruleMode === 'pro';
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
      const targetName = scapegoat?.name.replace(' (Bot)', '') ?? 'seseorang';
      const leadName = framedLead?.replace(' (Bot)', '');
      const lines = leadName
        ? [
            `Ada bekas tanda tangan atas nama ${leadName} pagi ini. Jelasin dong!`,
            `Menurutku ${targetName} paling mencurigakan hari ini.`,
          ]
        : [
            `Aku aman kok, justru ${targetName} mencurigakan.`,
            isPro
              ? `Kasus ${schemeName} ini ngarah ke rantai ${chain.join(', ')}. Aku curiga ${targetName}.`
              : `Kas kantor bocor lagi. Aku curiga sama ${targetName}.`,
          ];
      body = pickRandom(lines, rng);
    } else if (role.faction === 'NETRAL') {
      if (bot.roleId === 'konsultan_eksternal') {
        body = 'Kalian terlalu panik, jangan asal nuduh deh.';
      } else {
        body = 'Bos Koruptor pasti lagi pura-pura aman sekarang.';
      }
    } else if (bot.roleId === 'kasir_utama') {
      const isSelf = report?.targetId === bot.id;
      const lockedName = report?.targetName?.replace(' (Bot)', '') ?? 'satu orang';
      if (memo.dualControlHalved) {
        body = `Semalam aku kunci otorisasi transaksi ${lockedName} dan separuh pencairan kas tertahan! ${lockedName} jelas Bos Koruptor!`;
      } else if (memo.wasBlockedByCutoff) {
        body = isSelf
          ? 'Semalam aku kunci otorisasi transaksiku sendiri dan fitnah ke aku gagal. Aku aman!'
          : `Semalam aku kunci otorisasi transaksi ${lockedName} dan fitnah ke dia gagal. ${lockedName} aman!`;
      } else if (report?.isCensored) {
        body = 'Laporanku semalam diacak! Hati-hati waktu voting ya.';
      } else {
        body = isSelf
          ? 'Semalam aku kunci otorisasi transaksiku sendiri, aman.'
          : `Semalam aku kunci otorisasi transaksi ${lockedName}, aman.`;
      }
    } else {
      if (report && !report.isCensored && report.isSuspiciousResult && report.targetName) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = `Hasil ${role.abilityName} semalam: ${tName} mencurigakan! (Hati-hati bisa kena fitnah, tapi coba jelasin ${tName})`;
      } else if (report && !report.isCensored && report.targetName) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = framedLead
          ? `Hasil ${role.abilityName} semalam: ${tName} bersih. Soal ${framedLead.replace(' (Bot)', '')}, hati-hati kena fitnah!`
          : `Hasil ${role.abilityName} semalam: ${tName} bersih.`;
      } else if (report?.isCensored) {
        body = 'Laporanku semalam diacak, tidak bisa kubaca.';
      } else {
        body = isPro
          ? `Cek rantai ${chain.join(', ')} pagi ini. Jangan sampai salah pecat.`
          : 'Hati-hati jangan sampai salah pecat pegawai jujur.';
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
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction !== 'HITAM');
    if (whiteTargets.length === 0) return 'ABSTAIN';
    const framed = whiteTargets.find((p) => p.isFramedTonight);
    if (framed && rng() < 0.85) return framed.id;
    const sorted = [...whiteTargets].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    return sorted[0].id;
  }

  const scored = aliveOthers.map((p) => {
    let score = suspMap[p.id] ?? 0;
    if (humanTargetHint && p.id === humanTargetHint) {
      score += 0.45;
    }
    score += rng() * 0.25;
    return { player: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];

  if (top.score < 0.65 && state.day === 1) {
    return 'ABSTAIN';
  }

  return top.player.id;
}
