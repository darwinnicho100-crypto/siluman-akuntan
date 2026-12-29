import { FRAUD_SCHEME_LIST } from '../data/fraudSchemes';
import { NON_BLACK_ROLE_IDS, ROLES } from '../data/roles';
import {
  FraudSchemeId,
  GameState,
  NightActionSubmission,
  Player,
  RoleDefinition,
  RoleId,
  StreamItem,
} from '../types/game';

export type RngFn = () => number;

function pickRandom<T>(items: T[], rng: RngFn): T {
  return items[Math.floor(rng() * items.length)];
}

function roleOf(p: Player): RoleDefinition {
  if (p.roleId === 'hidden') {
    throw new Error(`Cannot resolve hidden role for player ${p.id}`);
  }
  return ROLES[p.roleId];
}

/**
 * Infers publicly claimed roles ONLY from public chat messages (never reads hidden roles).
 */
function inferClaimedRolesFromChat(state: GameState): Record<string, RoleId> {
  const claimed: Record<string, RoleId> = {};
  for (const item of state.stream) {
    if (item.kind !== 'CHAT' || item.isPrivate || !item.senderId) continue;
    const text = item.body.toLowerCase();
    if (text.includes('audit transaksi')) {
      claimed[item.senderId] = 'auditor_internal';
    } else if (text.includes('cek faktur pajak')) {
      claimed[item.senderId] = 'staff_pajak';
    } else if (text.includes('kunci otorisasi') || text.includes('tahan pencairan')) {
      claimed[item.senderId] = 'kasir_utama';
    } else if (text.includes('bukti serah terima')) {
      claimed[item.senderId] = 'kepala_gudang';
    } else if (text.includes('karyawan biasa')) {
      claimed[item.senderId] = 'karyawan';
    }
  }
  return claimed;
}

export function generateBotNightAction(
  bot: Player,
  state: GameState,
  rng: RngFn = Math.random
): NightActionSubmission {
  const botRoleId = bot.roleId as RoleId;
  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
  const role = roleOf(bot);

  if (botRoleId === 'dalang_fraud') {
    const usedSchemes = new Set(
      Object.values(state.nightActionsHistory)
        .flat()
        .map((a) => a.fraudSchemeId)
        .filter(Boolean)
    );
    const unused = FRAUD_SCHEME_LIST.filter((s) => !usedSchemes.has(s.id));
    const pool = unused.length > 0 ? unused : FRAUD_SCHEME_LIST;
    const chosen = pickRandom(pool, rng);
    return { actorId: bot.id, roleId: botRoleId, fraudSchemeId: chosen.id };
  }

  if (botRoleId === 'orang_dalam') {
    // Koruptor only knows own teammates (faction === 'HITAM'), never reads other players' roles
    const nonBlackOthers = aliveOthers.filter((p) => roleOf(p).faction !== 'HITAM');
    if (nonBlackOthers.length === 0) {
      return { actorId: bot.id, roleId: botRoleId };
    }

    // Consider Surat Mutasi Palsu from Night 2 onward using public chat claims only
    if (state.day >= 2 && !state.orangDalamMutationUsed) {
      const deadRoles = new Set<RoleId>(
        state.players
          .filter((p) => !p.isAlive && p.roleId !== 'hidden')
          .map((p) => p.roleId as RoleId)
      );
      const possibleRoles = NON_BLACK_ROLE_IDS.filter((r) => !deadRoles.has(r));
      const claimed = inferClaimedRolesFromChat(state);
      const priorityRoles: RoleId[] = ['auditor_internal', 'staff_pajak', 'kasir_utama', 'kepala_gudang'];

      const claimedCandidates = nonBlackOthers.filter(
        (p) => claimed[p.id] && possibleRoles.includes(claimed[p.id])
      );
      const highValueClaimed = claimedCandidates.filter((p) => priorityRoles.includes(claimed[p.id]));

      if (highValueClaimed.length > 0 && rng() < 0.75) {
        const chosenTarget = pickRandom(highValueClaimed, rng);
        return {
          actorId: bot.id,
          roleId: botRoleId,
          targetId: chosenTarget.id,
          mutationGuessRole: claimed[chosenTarget.id],
        };
      }

      if (state.day >= 3 && possibleRoles.length > 0 && rng() < 0.5) {
        const chosenTarget = pickRandom(nonBlackOthers, rng);
        const guess = claimed[chosenTarget.id] && possibleRoles.includes(claimed[chosenTarget.id])
          ? claimed[chosenTarget.id]
          : pickRandom(possibleRoles, rng);
        return {
          actorId: bot.id,
          roleId: botRoleId,
          targetId: chosenTarget.id,
          mutationGuessRole: guess,
        };
      }
    }

    const prev = nonBlackOthers.find((p) => p.id === state.orangDalamTargetId);
    if (prev) {
      return { actorId: bot.id, roleId: botRoleId, targetId: prev.id };
    }
    const target = pickRandom(nonBlackOthers, rng);
    return { actorId: bot.id, roleId: botRoleId, targetId: target.id };
  }

  if (botRoleId === 'kepala_gudang') {
    if (aliveOthers.length === 0) return { actorId: bot.id, roleId: botRoleId };
    // Protect someone who seems trustworthy (lowest suspicion or claimed checker)
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const claimed = inferClaimedRolesFromChat(state);
    const trustedClaimers = aliveOthers.filter(
      (p) =>
        (claimed[p.id] === 'auditor_internal' || claimed[p.id] === 'staff_pajak') &&
        (suspMap[p.id] ?? 0) <= 0.5
    );
    if (trustedClaimers.length > 0 && rng() < 0.7) {
      return { actorId: bot.id, roleId: botRoleId, targetId: pickRandom(trustedClaimers, rng).id };
    }
    const sortedCleanest = [...aliveOthers].sort((a, b) => (suspMap[a.id] ?? 0) - (suspMap[b.id] ?? 0));
    const topPool = sortedCleanest.slice(0, Math.min(3, sortedCleanest.length));
    return { actorId: bot.id, roleId: botRoleId, targetId: pickRandom(topPool, rng).id };
  }

  if (botRoleId === 'kasir_utama') {
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const aliveAll = state.players.filter((p) => p.isAlive);
    const sortedBySusp = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    const topSuspect = sortedBySusp[0];
    if (topSuspect && (suspMap[topSuspect.id] ?? 0) >= 2.0 && rng() < 0.65) {
      return { actorId: bot.id, roleId: botRoleId, targetId: topSuspect.id };
    }
    const lowSuspPool = aliveAll.filter((p) => (suspMap[p.id] ?? 0) <= 0.5);
    const pool = lowSuspPool.length > 0 ? lowSuspPool : aliveAll;
    const target = pickRandom(pool, rng);
    return { actorId: bot.id, roleId: botRoleId, targetId: target?.id };
  }

  if (role.needsNightTarget && aliveOthers.length > 0) {
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const sorted = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
    const topPool = sorted.slice(0, Math.min(3, sorted.length));
    const target = pickRandom(topPool, rng);
    return { actorId: bot.id, roleId: botRoleId, targetId: target.id };
  }

  return { actorId: bot.id, roleId: botRoleId };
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
 * Automatically chooses a target for HRD Bot's 1x Skorsing during Day.
 */
export function chooseBotHrdSkorsingTarget(
  state: GameState,
  rng: RngFn = Math.random
): { actorId: string; targetId: string } | null {
  if (state.hrdSkorsingUsed || state.phase !== 'DAY') return null;

  const hrdBot = state.players.find(
    (p) => p.isAlive && !p.isHuman && p.roleId === 'hrd_kepatuhan'
  );
  if (!hrdBot) return null;

  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== hrdBot.id);
  if (aliveOthers.length === 0) return null;

  const suspMap = state.botSuspicion[hrdBot.id] ?? {};
  const sorted = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
  const topSusp = suspMap[sorted[0].id] ?? 0;

  if (state.day === 1 && topSusp < 2.0) return null;
  if (state.day === 2 && topSusp < 1.5 && rng() > 0.65) return null;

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
  const nowStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  const shuffled = [...aliveBots].sort(() => rng() - 0.5);
  const speakers = shuffled.slice(0, Math.min(aliveBots.length, 4));
  const messages: StreamItem[] = [];

  for (let i = 0; i < speakers.length; i++) {
    const bot = speakers[i];
    const role = roleOf(bot);
    const report = state.privateReports.find((r) => r.day === state.day && r.recipientId === bot.id);
    const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
    const suspMap = state.botSuspicion[bot.id] ?? {};
    const topSuspect = [...aliveOthers].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0))[0];

    let body = '';

    if (role.faction === 'HITAM') {
      const nonBlackOthers = aliveOthers.filter((p) => roleOf(p).faction !== 'HITAM');
      const scapegoat = nonBlackOthers.length > 0 ? pickRandom(nonBlackOthers, rng) : topSuspect;
      const targetName = scapegoat?.name.replace(' (Bot)', '') ?? 'seseorang';
      const lines = [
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
      } else {
        body = isSelf
          ? 'Semalam aku kunci otorisasi transaksiku sendiri, tidak ada pencairan yang tertahan.'
          : `Semalam aku kunci otorisasi transaksi ${lockedName}, dia bukan Bos Koruptor.`;
      }
    } else if (bot.roleId === 'kepala_gudang') {
      body = 'Aku fokus jaga arsip dulu, jangan sampai asal buka jabatan biar tidak kena Surat Mutasi.';
    } else if (bot.roleId === 'hrd_kepatuhan') {
      body = 'Perhatikan dulu siapa yang paling mencurigakan sebelum voting dibuka.';
    } else if (bot.roleId === 'karyawan') {
      const lines = [
        'Aku karyawan biasa, kasih info hasil cek semalam dong biar nggak salah pecat.',
        'Jangan buru-buru voting sebelum ada bukti yang jelas.',
      ];
      body = pickRandom(lines, rng);
    } else {
      // Auditor & Staff Pajak (checkers)
      if (report && report.isSuspiciousResult && report.targetName) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = `Hasil ${role.abilityName} semalam: ${tName} KORUPTOR! Coba jelasin ${tName}.`;
      } else if (report && report.targetName && rng() < 0.6) {
        const tName = report.targetName.replace(' (Bot)', '');
        body = `Hasil ${role.abilityName} semalam: ${tName} bersih.`;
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
  if (state.suspendedPlayerId === bot.id) return 'ABSTAIN';
  const aliveOthers = state.players.filter((p) => p.isAlive && p.id !== bot.id);
  if (aliveOthers.length === 0) return 'ABSTAIN';

  const role = roleOf(bot);
  const suspMap = state.botSuspicion[bot.id] ?? {};

  if (role.faction === 'HITAM') {
    const nonBlackTargets = aliveOthers.filter((p) => roleOf(p).faction !== 'HITAM');
    if (nonBlackTargets.length === 0) return 'ABSTAIN';
    const sorted = [...nonBlackTargets].sort((a, b) => (suspMap[b.id] ?? 0) - (suspMap[a.id] ?? 0));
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
