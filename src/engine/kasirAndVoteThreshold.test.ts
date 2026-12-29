import { describe, expect, it } from 'vitest';
import { ROLES } from '../data/roles';
import { GameState, Player, RoleId } from '../types/game';
import { generateBotDayMessages } from './botAI';
import { initMatch, resolveNightMulti, resolveVoteMulti } from './gameEngine';

const rng = () => 0.42;

function allHuman(ruleMode: 'basic' | 'pro' = 'basic'): GameState {
  const base = initMatch({ humanRoleId: 'kasir_utama', ruleMode, rng });
  return { ...base, players: base.players.map((p) => ({ ...p, isHuman: true })) };
}

function byRole(state: GameState, roleId: RoleId): Player {
  return state.players.find((p) => p.roleId === roleId)!;
}

function lockTarget(state: GameState, targetRole: RoleId) {
  const kasir = byRole(state, 'kasir_utama');
  const target = byRole(state, targetRole);
  const next = resolveNightMulti(
    state,
    { [kasir.id]: { actorId: kasir.id, roleId: 'kasir_utama', targetId: target.id } },
    rng
  );
  const report = next.privateReports.find(
    (r) => r.recipientId === kasir.id && r.title === 'Tahan Pencairan'
  )!;
  const shown = next.stream
    .filter((s) => s.kind === 'PRIVATE_REPORT' && s.recipientId === kasir.id)
    .at(-1)!;
  return { next, report, shown, target };
}

function withDeadBos(state: GameState): GameState {
  return {
    ...state,
    day: 2,
    players: state.players.map((p) =>
      p.roleId === 'dalang_fraud' ? { ...p, isAlive: false, firedOnDay: 1 } : p
    ),
  };
}

/** Casts `plan` votes (target role -> number of votes) using voters that are not the target; the rest abstain. */
function vote(state: GameState, plan: [RoleId, number][], suspendedRole?: RoleId): GameState {
  const suspendedPlayerId = suspendedRole ? byRole(state, suspendedRole).id : null;
  const votes: Record<string, string | 'ABSTAIN'> = {};
  const free = state.players.filter((p) => p.isAlive && p.id !== suspendedPlayerId);
  for (const [roleId, count] of plan) {
    const targetId = byRole(state, roleId).id;
    for (let i = 0; i < count; i++) {
      const idx = free.findIndex((p) => p.id !== targetId);
      votes[free[idx].id] = targetId;
      free.splice(idx, 1);
    }
  }
  for (const p of free) votes[p.id] = 'ABSTAIN';
  return resolveVoteMulti({ ...state, phase: 'VOTE', suspendedPlayerId }, votes, null, rng);
}

const resultText = (s: GameState) => s.stream.find((i) => i.kind === 'VOTE_RESULT')!.body;

describe('Laporan Kasir (Tahan Pencairan)', () => {
  for (const mode of ['basic', 'pro'] as const) {
    it(`[${mode}] Orang Dalam dikunci saat Bos sudah keluar: tidak dibilang aman dan tidak bocor`, () => {
      const { next, report, shown, target } = lockTarget(withDeadBos(allHuman(mode)), 'orang_dalam');
      expect(report.body).not.toMatch(/aman|bersih|✓|orang dalam/i);
      expect(report.body).toContain(`#${target.seat} `);
      expect(report.body).toContain('bukan Bos Koruptor, tidak ada pencairan yang tertahan malam ini.');
      expect(report.body).toContain(
        'Bos sudah keluar, sisa koruptor tetap mengambil Rp 100 Jt dan tidak bisa ditahan.'
      );
      expect(report.isSuspiciousResult).toBe(false);
      expect(shown.body).toBe(report.body);
      expect(next.cash).toBe(900);
    });
  }

  it('laporannya sama persis untuk semua target bukan Bos, selain nama targetnya', () => {
    for (const state of [allHuman(), withDeadBos(allHuman())]) {
      const bodies = Object.values(ROLES)
        .filter((r) => r.id !== 'dalang_fraud' && r.id !== 'kasir_utama')
        .map((r) => {
          const { report, target } = lockTarget(state, r.id);
          return report.body.replace(`#${target.seat} ${target.name.replace(' (Bot)', '')}`, 'TARGET');
        });
      expect(bodies).toHaveLength(8);
      expect(new Set(bodies).size).toBe(1);
    }
  });

  it('pegawai jujur: netral "bukan Bos" tanpa catatan Bos keluar', () => {
    const { next, report } = lockTarget(allHuman(), 'karyawan');
    expect(report.body).toContain('bukan Bos Koruptor');
    expect(report.body).not.toMatch(/aman|bersih|sudah keluar/i);
    expect(next.cash).toBe(750);
  });

  it('mengunci diri sendiri juga tidak bilang aman', () => {
    const { report } = lockTarget(allHuman(), 'kasir_utama');
    expect(report.body).toBe(
      'Kamu mengunci transaksimu sendiri, tidak ada pencairan yang tertahan malam ini.'
    );
  });

  it('Bos aktif: tetap ketahuan dan pencurian jadi setengah', () => {
    const { next, report } = lockTarget(allHuman(), 'dalang_fraud');
    expect(report.body).toContain('BOS KORUPTOR!');
    expect(report.isSuspiciousResult).toBe(true);
    expect(next.cash).toBe(875);
  });

  it('bot Kasir tidak bilang aman di chat dan tetap menyebut "kunci otorisasi"', () => {
    const base = withDeadBos(allHuman());
    const kasir = byRole(base, 'kasir_utama');
    const { next } = lockTarget(base, 'orang_dalam');
    const botState: GameState = {
      ...next,
      phase: 'DAY',
      players: next.players.map((p) => (p.id === kasir.id ? { ...p, isHuman: false } : p)),
    };
    const texts = [0.01, 0.2, 0.42, 0.7, 0.95].flatMap((n) =>
      generateBotDayMessages(botState, () => n)
        .filter((m) => m.senderId === kasir.id)
        .map((m) => m.body)
    );
    const claim = texts.find((t) => t.includes('kunci otorisasi'));
    expect(claim).toContain('bukan Bos Koruptor');
    for (const t of texts) expect(t).not.toMatch(/\baman\b/i);
  });

  it('bot Kasir hanya curiga kalau benar-benar mengunci Bos aktif', () => {
    const start = allHuman();
    const kasir = byRole(start, 'kasir_utama');
    const bos = byRole(start, 'dalang_fraud');
    const seen = { bos: 0, other: 0 };
    for (let i = 0; i < 100; i++) {
      const pick = (i + 0.5) / 100;
      const night = resolveNightMulti(
        {
          ...start,
          players: start.players.map((p) => (p.id === kasir.id ? { ...p, isHuman: false } : p)),
          botSuspicion: { [kasir.id]: Object.fromEntries(start.players.map((p) => [p.id, 0])) },
        },
        {},
        () => pick
      );
      const { targetId } = night.privateReports.find((r) => r.recipientId === kasir.id)!;
      const raised = Object.entries(night.botSuspicion[kasir.id]).filter(([, v]) => v > 0);
      if (targetId === bos.id) {
        seen.bos++;
        expect(raised).toEqual([[bos.id, 5]]);
      } else {
        seen.other++;
        expect(raised).toEqual([]);
      }
    }
    expect(seen.bos).toBeGreaterThan(0);
    expect(seen.other).toBeGreaterThan(0);
  });
});

describe('Minimal 3 suara untuk memecat', () => {
  for (const top of ['konsultan_eksternal', 'karyawan', 'dalang_fraud'] as RoleId[]) {
    it(`2-1-1-1-1 dengan 4 abstain tidak memecat ${top}`, () => {
      const s = allHuman();
      const others = Object.values(ROLES).map((r) => r.id).filter((id) => id !== top).slice(0, 4);
      const voted = vote(s, [[top, 2], ...others.map((id): [RoleId, number] => [id, 1])]);
      const tally = voted.lastVoteTally!;
      expect(Object.values(tally.counts).sort()).toEqual([1, 1, 1, 1, 2]);
      expect(tally.abstainCount).toBe(4);
      expect(tally.eliminatedPlayerId).toBeNull();
      expect(tally).toMatchObject({ isBelowMinVotes: true, isTie: false, isQuorumFailed: false });
      expect(voted.winner).toBeNull();
      expect(voted.wrongFires).toBe(0);
      expect(voted.opinion).toBe('WTP');
      expect(voted.players.every((p) => p.isAlive)).toBe(true);
      expect(resultText(voted)).toBe(
        'Suara terbanyak cuma 2, belum cukup untuk memecat (minimal 3). Tidak ada yang dipecat.'
      );
    });
  }

  it('Konsultan dengan 3 suara terbanyak unik dipecat dan menang solo', () => {
    const voted = vote(allHuman(), [['konsultan_eksternal', 3], ['karyawan', 2]]);
    expect(byRole(voted, 'konsultan_eksternal').isAlive).toBe(false);
    expect(voted.winner?.faction).toBe('SOLO_KONSULTAN');
  });

  it('seri 3-3 dan 2-2 tidak memecat siapa pun dan pesannya tetap seri', () => {
    for (const n of [3, 2]) {
      // At 2-2 keep abstentions at half by adding single votes.
      const extra: [RoleId, number][] = n === 2 ? [['staff_pajak', 1]] : [];
      const voted = vote(allHuman(), [['konsultan_eksternal', n], ['karyawan', n], ...extra]);
      expect(voted.lastVoteTally).toMatchObject({ isTie: true, isBelowMinVotes: false, eliminatedPlayerId: null });
      expect(resultText(voted)).toBe('Voting seri. Tidak ada yang dipecat.');
    }
  });

  it('abstain lebih dari setengah tetap memakai pesan lewati', () => {
    const voted = vote(allHuman(), [['karyawan', 4]]);
    expect(voted.lastVoteTally).toMatchObject({ isQuorumFailed: true, isBelowMinVotes: false, eliminatedPlayerId: null });
    expect(resultText(voted)).toBe('Mayoritas pilih lewati (6/10). Tidak ada yang dipecat.');
  });

  it('pemain yang diskors tetap tidak dihitung sebagai pemilih', () => {
    const voted = vote(allHuman(), [['konsultan_eksternal', 2], ['karyawan', 1], ['staff_pajak', 1], ['auditor_internal', 1]], 'hrd_kepatuhan');
    const tally = voted.lastVoteTally!;
    expect(Object.keys(tally.votesByVoter)).toHaveLength(9);
    expect(tally.abstainCount).toBe(4);
    expect(tally.isBelowMinVotes).toBe(true);
    expect(tally.eliminatedPlayerId).toBeNull();
  });
});
