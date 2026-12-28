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
    // Prefer schemes that haven't been used yet, or high impact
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
    // Frame an alive White Team player
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const target = whiteTargets.length > 0 ? pickRandom(whiteTargets, rng) : pickRandom(aliveOthers, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (bot.roleId === 'makelar_faktur') {
    // Censor a White Team investigator
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
    const target = whiteTargets.length > 0 ? pickRandom(whiteTargets, rng) : pickRandom(aliveOthers, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (bot.roleId === 'kasir_utama') {
    // Protect self or an alive player who might be framed
    const candidates = state.players.filter((p) => p.isAlive);
    const target = pickRandom(candidates, rng);
    return { actorId: bot.id, roleId: bot.roleId, targetId: target?.id };
  }

  if (role.needsNightTarget && aliveOthers.length > 0) {
    // Prefer players with highest suspicion or uninspected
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

export function generateBotDayMessages(
  state: GameState,
  rng: RngFn = Math.random
): StreamItem[] {
  const aliveBots = state.players.filter((p) => p.isAlive && !p.isHuman);
  if (aliveBots.length === 0 || !state.currentMemo) return [];

  const chain = state.currentMemo.divisionChain;
  const schemeName = state.currentMemo.scheme.name;
  const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  // Shuffle bots and pick 3 to 5 speakers for crisp, readable debate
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
      // Syndicate bots deflect smoothly and cast subtle doubt on White Team
      const whiteOthers = aliveOthers.filter((p) => ROLES[p.roleId].faction === 'PUTIH');
      const scapegoat = whiteOthers.length > 0 ? pickRandom(whiteOthers, rng) : topSuspect;
      const lines = [
        `Kasus ${schemeName} ini menyeret rantai ${chain.join(' — ')}. Jangan langsung menuduh satu orang, tapi gerak-gerik ${scapegoat?.name ?? 'beberapa staf'} agak janggal pagi ini.`,
        `Aku sudah cek arsip bagianku dan tidak ada selisih. Justru ${scapegoat?.name ?? 'salah satu dari kita'} dari tadi diam soal alibi ${chain[0]}.`,
        `Hati-hati, Pemalsu Tanda Tangan pasti main malam tadi. Kalau ada yang terlalu cepat mengklaim bersih seperti ${scapegoat?.name ?? 'itu'}, patut dicurigai.`,
      ];
      body = pickRandom(lines, rng);
    } else if (role.faction === 'NETRAL') {
      if (bot.roleId === 'konsultan_eksternal') {
        // Provokes slight suspicion to try to get voted out
        body = `Menurutku memo ${schemeName} ini terlalu dibesar-besarkan. Kenapa kalian sibuk mengurus rantai ${chain.join(', ')}? Mungkin kas memang salah catat saja.`;
      } else {
        body = `Dari pola transaksi ${schemeName}, jejak Dalang Fraud pasti bersembunyi di balik alibi ${chain[1]} dan ${chain[2]}. Aku sedang mencocokkan profilnya.`;
      }
    } else {
      // White Team bots share investigative hints without recklessly exposing role
      if (report && !report.isCensored && report.isSuspiciousResult && report.targetName) {
        body = `Dari pengecekan malam tadi, ada kejanggalan serius pada berkas ${report.targetName}. Bisa jadi pelaku asli, atau korban Stempel Palsu — tolong ${report.targetName} jelaskan alibinya!`;
      } else if (report && !report.isCensored && report.targetName) {
        body = `Pengecekan malamku pada ${report.targetName} menunjukkan catatan normal. Fokus kita sebaiknya ke jalur ${chain.join(' → ')} yang terkait ${schemeName}.`;
      } else if (report?.isCensored) {
        body = `Aneh, laporan pagi divisiku teracak total! Sepertinya Makelar Faktur Bodong sedang beroperasi. Hati-hati saat voting nanti.`;
      } else {
        body = `Rantai 3 Divisi pagi ini adalah ${chain.join(', ')}. Mari cocokkan alibi dulu sebelum ambil keputusan PHK, jangan sampai opini audit turun.`;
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
    // Syndicate votes for a White Team player (preferring framed or human-targeted White player)
    const whiteTargets = aliveOthers.filter((p) => ROLES[p.roleId].faction !== 'HITAM');
    if (whiteTargets.length === 0) return 'ABSTAIN';
    const framed = whiteTargets.find((p) => p.isFramedTonight);
    if (framed && rng() < 0.72) return framed.id;
    const sorted = [...whiteTargets].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    return sorted[0].id;
  }

  // White Team & Neutral bots vote based on suspicion scores
  const scored = aliveOthers.map((p) => {
    let score = suspMap[p.id] ?? 0;
    if (humanTargetHint && p.id === humanTargetHint) {
      score += 0.6; // slight weight to active courtroom accusations
    }
    score += rng() * 0.8; // natural uncertainty
    return { player: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];

  // If suspicion is very low on Day 1, small chance to abstain
  if (top.score < 0.95 && state.day === 1 && rng() < 0.15) {
    return 'ABSTAIN';
  }

  return top.player.id;
}
